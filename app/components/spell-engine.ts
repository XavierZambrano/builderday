import { Application, Container, Graphics, Sprite, Texture } from "pixi.js";
import { AdvancedBloomFilter } from "pixi-filters";
import gsap from "gsap";
import type { Particles, Shape, SpellResult } from "../../lib/game";

// The spell animation engine. One routine per shape; colors, glyph and particle style
// change the look. GSAP and the Pixi ticker share one clock, so slow motion slows everything.

export type Point = { x: number; y: number };
export interface PlayOptions {
  /** Ground line (px) under the target, for rain, waves and scorch marks. */
  groundY: number;
  /** The Arbiter was delighted: add a golden glow. */
  golden?: boolean;
}

type P = {
  s: Sprite;
  vx: number; vy: number;
  life: number; max: number;
  drag: number; grav: number;
  spin: number; sway: number; grow: number;
  alpha: number;
};

type Ctx = {
  spell: SpellResult;
  from: Point; to: Point; self: Point;
  colors: number[];
  k: number; // intensity 0.1–1
  u: number; // screen scale
  groundY: number;
  style: Particles;
  glyph: Texture;
  onImpact: () => void;
  /** Called when the spell leaves the caster (starts slow motion for the cinematic). */
  onLaunch: () => void;
};

// ---------- textures (drawn once) ----------
const texCache = new Map<string, Texture>();
function canvasTex(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): Texture {
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d")!, size);
    t = Texture.from(c);
    texCache.set(key, t);
  }
  return t;
}
const dotTex = () =>
  canvasTex("dot", 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
const ringTex = () =>
  canvasTex("ring", 64, (ctx, s) => {
    ctx.strokeStyle = "white";
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "white";
    ctx.fill();
  });
const shardTex = () =>
  canvasTex("shard", 64, (ctx, s) => {
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2 + 7, s / 2);
    ctx.lineTo(s / 2, s);
    ctx.lineTo(s / 2 - 7, s / 2);
    ctx.closePath();
    ctx.fill();
  });
const leafTex = () =>
  canvasTex("leaf", 64, (ctx, s) => {
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.ellipse(s / 2, s / 2, s / 2 - 4, s / 5, Math.PI / 5, 0, Math.PI * 2);
    ctx.fill();
  });
const starTex = () =>
  canvasTex("star", 64, (ctx, s) => {
    ctx.fillStyle = "white";
    ctx.beginPath();
    const c = s / 2;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? c - 2 : c / 4;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  });
const glyphTex = (glyph: string) =>
  canvasTex(`g:${glyph}`, 128, (ctx) => {
    ctx.font = "96px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, 64, 70);
  });

// How each particle style moves.
const STYLES: Record<Particles, { tex: () => Texture; scale: [number, number]; speed: number; grav: number; drag: number; life: [number, number]; spin: number; sway: number; grow: number; add: boolean; alpha: number }> = {
  sparks: { tex: dotTex, scale: [0.12, 0.35], speed: 1.2, grav: 0.12, drag: 0.95, life: [28, 50], spin: 0, sway: 0, grow: 1, add: true, alpha: 1 },
  smoke: { tex: dotTex, scale: [0.7, 1.5], speed: 0.4, grav: -0.03, drag: 0.97, life: [60, 95], spin: 0, sway: 0.02, grow: 1.012, add: false, alpha: 0.35 },
  bubbles: { tex: ringTex, scale: [0.18, 0.45], speed: 0.6, grav: -0.06, drag: 0.98, life: [50, 80], spin: 0, sway: 0.06, grow: 1, add: true, alpha: 0.9 },
  shards: { tex: shardTex, scale: [0.25, 0.6], speed: 1.4, grav: 0.15, drag: 0.96, life: [35, 55], spin: 0.25, sway: 0, grow: 1, add: true, alpha: 1 },
  leaves: { tex: leafTex, scale: [0.25, 0.5], speed: 0.8, grav: 0.04, drag: 0.97, life: [60, 95], spin: 0.08, sway: 0.15, grow: 1, add: false, alpha: 0.95 },
  stars: { tex: starTex, scale: [0.18, 0.5], speed: 1, grav: 0, drag: 0.94, life: [40, 70], spin: 0.1, sway: 0, grow: 1, add: true, alpha: 1 },
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const hex = (c: string) => parseInt(c.replace("#", ""), 16) || 0xffffff;
/** Waits on the GSAP clock, so it slows down with slow motion. */
const pause = (s: number) => new Promise<void>((r) => gsap.delayedCall(s, r));
const MAX_PARTICLES = 1800;

export class SpellEngine {
  private particles: P[] = [];
  private pool: Sprite[] = [];
  private marks = new Container();
  private fx = new Container();
  private dim = new Graphics(); // darkens the arena under the effects
  private flash = new Graphics(); // white flash over everything
  private budget: number;
  private reduced: boolean;

  private constructor(private app: Application) {
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.budget = (window.innerWidth < 640 ? 0.45 : 1) * (this.reduced ? 0.4 : 1);
    app.stage.addChild(this.marks, this.dim, this.fx, this.flash);
    if (window.innerWidth >= 640 && !this.reduced) {
      this.fx.filters = [new AdvancedBloomFilter({ threshold: 0.25, bloomScale: 1.3, brightness: 1, blur: 6, quality: 4 })];
    }
    app.ticker.add((t) => this.update(t.deltaTime));
  }

  static async create(host: HTMLElement): Promise<SpellEngine> {
    const app = new Application();
    await app.init({ backgroundAlpha: 0, resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
    host.appendChild(app.canvas);
    return new SpellEngine(app);
  }

  destroy() {
    this.setSpeed(1);
    this.app.destroy(true, { children: true });
  }

  // ---------- particles ----------
  private update(dt: number) {
    this.fx.filterArea = this.app.screen;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vx = p.vx * p.drag + (p.sway ? Math.sin(p.life * 0.15) * p.sway : 0);
      p.vy = p.vy * p.drag + p.grav * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.spin * dt;
      if (p.grow !== 1) p.s.scale.set(p.s.scale.x * p.grow);
      p.life -= dt;
      p.s.alpha = p.alpha * Math.min(1, p.life / (p.max * 0.5));
      if (p.life <= 0) {
        p.s.removeFromParent();
        this.pool.push(p.s);
        this.particles.splice(i, 1);
      }
    }
  }

  private emit(x: number, y: number, style: Particles, color: number, o: { vx?: number; vy?: number; speed?: number; scale?: number; life?: number } = {}) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const st = STYLES[style];
    const s = this.pool.pop() ?? new Sprite();
    s.texture = st.tex();
    s.anchor.set(0.5);
    s.blendMode = st.add ? "add" : "normal";
    s.tint = style === "smoke" ? mix(color, 0x9a94a8, 0.6) : color;
    s.position.set(x, y);
    s.rotation = Math.random() * Math.PI * 2;
    s.scale.set(rand(...st.scale) * (o.scale ?? 1));
    this.fx.addChild(s);
    const a = Math.random() * Math.PI * 2;
    const v = (o.speed ?? 3) * st.speed * rand(0.3, 1);
    const max = o.life ?? rand(...st.life);
    this.particles.push({
      s,
      vx: o.vx ?? Math.cos(a) * v,
      vy: o.vy ?? Math.sin(a) * v,
      life: max, max,
      drag: st.drag, grav: st.grav,
      spin: st.spin * rand(-1, 1), sway: st.sway, grow: st.grow,
      alpha: st.alpha,
    });
  }

  private spray(at: Point, ctx: Ctx, count: number, speed: number, style: Particles = ctx.style) {
    const n = Math.round(count * this.budget);
    for (let i = 0; i < n; i++) this.emit(at.x, at.y, style, ctx.colors[i % ctx.colors.length], { speed, scale: 0.8 + ctx.k });
  }

  private glyph(ctx: Ctx, at: Point, size: number): Sprite {
    const g = new Sprite(ctx.glyph);
    g.anchor.set(0.5);
    g.position.set(at.x, at.y);
    g.scale.set(size / 128);
    this.fx.addChild(g);
    return g;
  }

  /** Runs `fn` every tick until the returned stop function is called. */
  private every(fn: () => void): () => void {
    const tick = () => fn();
    this.app.ticker.add(tick);
    return () => this.app.ticker.remove(tick);
  }

  private setSpeed(s: number) {
    gsap.globalTimeline.timeScale(s);
    if (this.app?.ticker) this.app.ticker.speed = s;
  }

  // ---------- shared beats ----------
  private async charge(at: Point, ctx: Ctx) {
    const n = Math.round((14 + ctx.k * 26) * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (50 + ctx.k * 60) * ctx.u;
      this.emit(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, "sparks", pick(ctx.colors), { vx: -Math.cos(a) * r / 16, vy: -Math.sin(a) * r / 16, life: 16, scale: 1.2 });
    }
    await pause(0.28);
  }

  private async impact(at: Point, ctx: Ctx, scale = 1) {
    ctx.onImpact();
    const k = ctx.k * scale;
    this.spray(at, ctx, 40 + k * 170, 3 + k * 7);
    if (ctx.style !== "sparks") this.spray(at, ctx, 20 + k * 40, 4 + k * 6, "sparks");

    const ring = new Graphics().circle(0, 0, 40).stroke({ width: 6, color: ctx.colors[0], alpha: 0.9 });
    ring.position.set(at.x, at.y);
    ring.blendMode = "add";
    ring.scale.set(0.2);
    this.fx.addChild(ring);
    gsap.to(ring.scale, { x: 1.5 + k * 4, y: 1.5 + k * 4, duration: 0.5, ease: "power2.out" });
    gsap.to(ring, { alpha: 0, duration: 0.5, ease: "power1.in", onComplete: () => ring.destroy() });

    if (ctx.spell.effect === "damage" || ctx.spell.effect === "stun") this.mark(ctx);
    await pause(0.2);
  }

  /** Scorch, frost or slime left on the ground under the target; fades over a few seconds. */
  private mark(ctx: Ctx) {
    const rx = (40 + ctx.k * 70) * ctx.u;
    const g = new Graphics()
      .ellipse(0, 0, rx, rx * 0.18)
      .fill({ color: mix(ctx.colors[0], 0x000000, 0.55), alpha: 0.7 })
      .ellipse(0, 0, rx * 0.6, rx * 0.1)
      .fill({ color: ctx.colors[0], alpha: 0.35 });
    g.position.set(ctx.to.x, ctx.groundY);
    this.marks.addChild(g);
    gsap.to(g, { alpha: 0, duration: 4, delay: 1.5, onComplete: () => g.destroy() });
  }

  // ---------- the 8 shapes ----------
  private async projectile(ctx: Ctx) {
    const { from, to } = ctx;
    await this.charge(from, ctx);
    ctx.onLaunch();
    const g = this.glyph(ctx, from, (44 + ctx.k * 70) * ctx.u);
    const stop = this.every(() => {
      for (let i = 0; i < 3 * this.budget + 1; i++) this.emit(g.x, g.y, ctx.style, pick(ctx.colors), { speed: 1.2, scale: 0.6 + ctx.k });
      g.rotation += 0.15;
    });
    const arc = (100 + ctx.k * 80) * ctx.u;
    const st = { t: 0 };
    await gsap.to(st, {
      t: 1, duration: 0.75, ease: "power1.in",
      onUpdate: () => g.position.set(from.x + (to.x - from.x) * st.t, from.y + (to.y - from.y) * st.t - Math.sin(st.t * Math.PI) * arc),
    });
    stop();
    g.destroy();
    await this.impact(to, ctx);
  }

  private async beam(ctx: Ctx) {
    const { from, to } = ctx;
    await this.charge(from, ctx);
    ctx.onLaunch();
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const w = (14 + ctx.k * 46) * ctx.u;
    const beam = new Container();
    beam.position.set(from.x, from.y);
    beam.rotation = Math.atan2(dy, dx);
    const glow = new Graphics().rect(0, -w, len, w * 2).fill({ color: ctx.colors[0], alpha: 0.45 });
    const mid = new Graphics().rect(0, -w * 0.5, len, w).fill({ color: ctx.colors[1], alpha: 0.8 });
    const core = new Graphics().rect(0, -w * 0.18, len, w * 0.36).fill({ color: 0xffffff, alpha: 1 });
    for (const g of [glow, mid, core]) { g.blendMode = "add"; beam.addChild(g); }
    beam.scale.set(0, 1);
    this.fx.addChild(beam);

    await gsap.to(beam.scale, { x: 1, duration: 0.18, ease: "power3.out" });
    ctx.onImpact();
    const riders: Sprite[] = [];
    const stop = this.every(() => {
      beam.scale.y = rand(0.8, 1.25);
      const t = Math.random();
      this.emit(from.x + dx * t, from.y + dy * t, ctx.style, pick(ctx.colors), { speed: 2, scale: 0.7 + ctx.k });
      this.emit(to.x, to.y, "sparks", pick(ctx.colors), { speed: 6 + ctx.k * 6, scale: 1 });
      if (Math.random() < 0.15 && riders.length < 8) {
        const r = this.glyph(ctx, from, (30 + ctx.k * 30) * ctx.u);
        riders.push(r);
        gsap.to(r.position, { x: to.x, y: to.y, duration: 0.35, ease: "none", onComplete: () => r.destroy() });
      }
    });
    await pause(0.5 + ctx.k * 0.4);
    stop();
    await gsap.to(beam, { alpha: 0, duration: 0.25 });
    beam.destroy({ children: true });
    await this.impact(to, ctx, 0.8);
  }

  private async rain(ctx: Ctx) {
    const { to } = ctx;
    await this.charge(ctx.from, ctx);
    ctx.onLaunch();
    const W = this.app.screen.width;
    const width = Math.min(W, (160 + ctx.k * W) * ctx.u);
    const n = Math.round((10 + ctx.k * 40) * Math.max(0.6, this.budget));
    const size = (28 + ctx.k * 34) * ctx.u;
    let hitOnce = false;
    const drops = Array.from({ length: n }, (_, i) => {
      const x = to.x + rand(-width / 2, width / 2);
      const g = this.glyph(ctx, { x, y: -60 - rand(0, 200) }, size * rand(0.7, 1.2));
      g.rotation = rand(-0.4, 0.4);
      const land = ctx.groundY - rand(0, 30);
      return gsap.to(g, {
        y: land, duration: rand(0.45, 0.75), delay: (i / n) * 0.9, ease: "power2.in",
        onUpdate: () => Math.random() < 0.3 && this.emit(g.x, g.y, ctx.style, pick(ctx.colors), { vx: 0, vy: -1, scale: 0.6 }),
        onComplete: () => {
          if (!hitOnce && Math.abs(x - to.x) < width / 4) { hitOnce = true; ctx.onImpact(); }
          for (let j = 0; j < 6 * this.budget + 1; j++) this.emit(g.x, land, ctx.style, pick(ctx.colors), { speed: 3, scale: 0.7 });
          g.destroy();
        },
      });
    });
    await Promise.all(drops);
    await this.impact(to, ctx, 0.7);
  }

  private async burst(ctx: Ctx) {
    const { to } = ctx;
    ctx.onLaunch();
    // Gather at the target, then explode.
    const n = Math.round((20 + ctx.k * 50) * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (120 + ctx.k * 160) * ctx.u;
      this.emit(to.x + Math.cos(a) * r, to.y + Math.sin(a) * r, ctx.style, pick(ctx.colors), { vx: -Math.cos(a) * r / 22, vy: -Math.sin(a) * r / 22, life: 22, scale: 1 + ctx.k });
    }
    const g = this.glyph(ctx, to, 20);
    gsap.to(g.scale, { x: 0.6, y: 0.6, duration: 0.45, ease: "power2.in" });
    await pause(0.45);
    const big = (1.5 + ctx.k * 3.5) * ctx.u;
    gsap.to(g.scale, { x: big, y: big, duration: 0.4, ease: "power3.out" });
    gsap.to(g, { alpha: 0, duration: 0.5, delay: 0.1, onComplete: () => g.destroy() });
    await this.impact(to, ctx, 1.5);
  }

  private async summon(ctx: Ctx) {
    const { from, to } = ctx;
    await this.charge(from, ctx);
    ctx.onLaunch();
    const n = Math.round((6 + ctx.k * 30) * Math.max(0.5, this.budget));
    const size = (26 + ctx.k * 24) * ctx.u;
    let hitOnce = false;
    const flights = Array.from({ length: n }, (_, i) => {
      const start = { x: from.x + rand(-60, 30) * ctx.u, y: from.y + rand(-80, 80) * ctx.u };
      const g = this.glyph(ctx, start, size * rand(0.7, 1.2));
      const st = { t: 0 };
      const wob = rand(20, 70) * ctx.u, freq = rand(2, 5), phase = rand(0, 6);
      const end = { x: to.x + rand(-40, 40) * ctx.u, y: to.y + rand(-50, 50) * ctx.u };
      return gsap.to(st, {
        t: 1, duration: rand(0.7, 1.1), delay: i * 0.035, ease: "power1.inOut",
        onUpdate: () => {
          g.x = start.x + (end.x - start.x) * st.t;
          g.y = start.y + (end.y - start.y) * st.t + Math.sin(st.t * Math.PI * freq + phase) * wob;
          g.scale.x = (Math.sign(end.x - start.x) || 1) * Math.abs(g.scale.y);
          if (Math.random() < 0.35) this.emit(g.x, g.y, ctx.style, pick(ctx.colors), { speed: 0.8, scale: 0.5 });
        },
        onComplete: () => {
          if (!hitOnce) { hitOnce = true; ctx.onImpact(); }
          for (let j = 0; j < 5 * this.budget + 1; j++) this.emit(g.x, g.y, ctx.style, pick(ctx.colors), { speed: 3, scale: 0.6 });
          g.destroy();
        },
      });
    });
    await Promise.all(flights);
    await this.impact(to, ctx, 0.7);
  }

  private async shield(ctx: Ctx) {
    const at = ctx.self;
    const r = (70 + ctx.k * 50) * ctx.u;
    const dome = new Graphics()
      .circle(0, 0, r).fill({ color: ctx.colors[0], alpha: 0.14 })
      .circle(0, 0, r).stroke({ width: 5, color: ctx.colors[1], alpha: 0.9 })
      .circle(0, 0, r * 0.82).stroke({ width: 2, color: 0xffffff, alpha: 0.5 });
    dome.blendMode = "add";
    dome.position.set(at.x, at.y);
    dome.scale.set(0);
    this.fx.addChild(dome);
    ctx.onImpact();
    gsap.to(dome.scale, { x: 1, y: 1, duration: 0.45, ease: "back.out(2)" });
    const orbit = Array.from({ length: 6 }, () => this.glyph(ctx, at, (24 + ctx.k * 16) * ctx.u));
    const st = { a: 0 };
    const spin = gsap.to(st, {
      a: Math.PI * 4, duration: 1.4, ease: "power1.inOut",
      onUpdate: () => orbit.forEach((g, i) => {
        const a = st.a + (i / orbit.length) * Math.PI * 2;
        g.position.set(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.9);
        if (Math.random() < 0.2) this.emit(g.x, g.y, ctx.style, pick(ctx.colors), { speed: 0.6, scale: 0.6 });
      }),
    });
    await spin;
    orbit.forEach((g) => gsap.to(g, { alpha: 0, duration: 0.3, onComplete: () => g.destroy() }));
    await gsap.to(dome, { alpha: 0, duration: 0.4 });
    dome.destroy();
  }

  private async aura(ctx: Ctx) {
    const at = ctx.self;
    const glow = new Sprite(dotTex());
    glow.anchor.set(0.5);
    glow.tint = ctx.colors[0];
    glow.alpha = 0.55;
    glow.blendMode = "add";
    glow.position.set(at.x, at.y);
    glow.scale.set(0.5);
    this.fx.addChild(glow);
    ctx.onImpact();
    const big = (3.5 + ctx.k * 3) * ctx.u;
    gsap.to(glow.scale, { x: big, y: big * 1.3, duration: 0.6, ease: "power2.out", yoyo: true, repeat: 1 });
    const foot = ctx.groundY;
    const stop = this.every(() => {
      for (let i = 0; i < 3 * this.budget + 1; i++) {
        this.emit(at.x + rand(-60, 60) * ctx.u, foot - rand(0, 20), ctx.style, pick(ctx.colors), { vx: rand(-0.3, 0.3), vy: -rand(2, 4) - ctx.k * 3, scale: 0.7 + ctx.k });
      }
      if (Math.random() < 0.08) {
        const g = this.glyph(ctx, { x: at.x + rand(-50, 50) * ctx.u, y: foot }, (22 + ctx.k * 20) * ctx.u);
        gsap.to(g, { y: foot - rand(120, 220) * ctx.u, alpha: 0, duration: 1, ease: "power1.out", onComplete: () => g.destroy() });
      }
    });
    await pause(1.2);
    stop();
    await gsap.to(glow, { alpha: 0, duration: 0.3 });
    glow.destroy();
  }

  private async wave(ctx: Ctx) {
    const { from, to } = ctx;
    await this.charge(from, ctx);
    ctx.onLaunch();
    const dir = Math.sign(to.x - from.x) || 1;
    const h = (50 + ctx.k * 220) * ctx.u;
    const endX = dir > 0 ? this.app.screen.width + 80 : -80;
    const crest = Array.from({ length: Math.round(3 + ctx.k * 5) }, (_, i) => this.glyph(ctx, { x: from.x, y: ctx.groundY - (h * (i + 1)) / 7 }, (30 + ctx.k * 30) * ctx.u));
    const st = { x: from.x };
    let hit = false;
    await gsap.to(st, {
      x: endX, duration: 1.1, ease: "power1.in",
      onUpdate: () => {
        const n = Math.round((6 + ctx.k * 10) * this.budget);
        for (let i = 0; i < n; i++) this.emit(st.x + rand(-20, 10) * dir, ctx.groundY - rand(0, h), ctx.style, pick(ctx.colors), { vx: dir * rand(1, 4), vy: -rand(0, 2), scale: 0.8 + ctx.k });
        crest.forEach((g, i) => g.position.set(st.x - dir * i * 6, ctx.groundY - (h * (i + 1)) / (crest.length + 1) + Math.sin(st.x / 30 + i) * 8));
        if (!hit && (st.x - to.x) * dir >= 0) {
          hit = true;
          ctx.onImpact();
          this.spray(to, ctx, 40 + ctx.k * 80, 3 + ctx.k * 5);
          this.mark(ctx);
        }
      },
    });
    crest.forEach((g) => g.destroy());
  }

  private async fizzle(ctx: Ctx) {
    const { from } = ctx;
    const g = this.glyph(ctx, from, 30 * ctx.u);
    for (let i = 0; i < 18; i++) this.emit(from.x, from.y, "smoke", 0x777777, { vx: rand(-1, 1), vy: -rand(0.5, 1.5), scale: 0.8 });
    await gsap.to(g, { y: from.y + 60, alpha: 0, rotation: 2, duration: 0.7, ease: "power2.in" });
    g.destroy();
  }

  // ---------- director ----------
  async play(spell: SpellResult, from: Point, to: Point, opts: PlayOptions): Promise<void> {
    const colors = spell.visual.colors.map(hex);
    if (opts.golden) colors.push(0xffd166, 0xfff1b0);
    const selfEffect = spell.effect === "heal" || spell.effect === "shield";
    const ctx: Ctx = {
      spell, from, to, self: { x: from.x - (to.x - from.x) * 0.08, y: from.y + 20 },
      colors,
      k: Math.max(0.1, Math.min(1, spell.visual.intensity / 10)),
      u: Math.max(0.6, Math.min(1.3, this.app.screen.width / 1100)),
      groundY: opts.groundY,
      style: spell.visual.particles,
      glyph: glyphTex(spell.visual.glyph),
      onImpact: () => {},
      onLaunch: () => {},
    };

    if (spell.fizzled) return this.fizzle(ctx);

    // Heals and shields stay on the caster; attacks shaped like shields or auras become bursts.
    let shape: Shape = spell.visual.shape;
    if (selfEffect && shape !== "shield" && shape !== "aura") shape = spell.effect === "shield" ? "shield" : "aura";
    if (!selfEffect && (shape === "shield" || shape === "aura")) shape = "burst";

    const cinematic = spell.power >= 8 && !this.reduced && !selfEffect;
    if (cinematic) {
      // Darken the arena and slow everything down until the hit lands.
      const { width, height } = this.app.screen;
      this.dim.clear().rect(0, 0, width, height).fill({ color: 0x05030f, alpha: 1 });
      this.dim.alpha = 0;
      gsap.to(this.dim, { alpha: 0.6, duration: 0.25 });
      await pause(0.25);
      let landed = false;
      ctx.onLaunch = () => {
        if (landed) return;
        this.setSpeed(0.35);
        // Never stay in slow motion longer than ~1.4 real seconds.
        setTimeout(() => ctx.onImpact(), 1400);
      };
      ctx.onImpact = () => {
        if (landed) return;
        landed = true;
        this.setSpeed(1);
        this.flash.clear().rect(0, 0, width, height).fill({ color: 0xffffff, alpha: 1 });
        this.flash.alpha = 0.9;
        gsap.to(this.flash, { alpha: 0, duration: 0.45, ease: "power2.out" });
      };
    }

    try {
      await this[shape](ctx);
    } catch (err) {
      console.error("spell routine failed, playing fallback", err);
      this.setSpeed(1);
      await this.impact(to, ctx);
    } finally {
      ctx.onImpact();
      if (cinematic) gsap.to(this.dim, { alpha: 0, duration: 0.6, delay: 0.3 });
    }
  }
}

function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}
