"use client";

import { useEffect, useRef } from "react";
import { Application, Container, Sprite, Texture } from "pixi.js";
import gsap from "gsap";
import type { SpellResult } from "../../lib/game";

// Full-screen, see-through WebGL layer for spell effects. Clicks pass through it.
// For now every shape plays one generic routine (glowing projectile + impact burst);
// the animation engine replaces `play` with one routine per shape.

export type Point = { x: number; y: number };
export interface EffectsHandle {
  play(spell: SpellResult, from: Point, to: Point): Promise<void>;
}

type Particle = { s: Sprite; vx: number; vy: number; life: number; max: number; drag: number; grav: number };

const glyphCache = new Map<string, Texture>();
function glyphTexture(glyph: string): Texture {
  let t = glyphCache.get(glyph);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.font = "96px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, 64, 70);
    t = Texture.from(c);
    glyphCache.set(glyph, t);
  }
  return t;
}

let dotTex: Texture | undefined;
function dotTexture(): Texture {
  if (!dotTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.6)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    dotTex = Texture.from(c);
  }
  return dotTex;
}

const hex = (c: string) => parseInt(c.replace("#", ""), 16) || 0xffffff;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function EffectsLayer({ onReady }: { onReady: (h: EffectsHandle | null) => void }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const app = new Application();
    const particles: Particle[] = [];
    const pool: Sprite[] = [];
    const layer = new Container();

    const spawn = (x: number, y: number, color: number, o: Partial<Omit<Particle, "s">> & { scale?: number } = {}) => {
      const s = pool.pop() ?? new Sprite(dotTexture());
      s.texture = dotTexture();
      s.anchor.set(0.5);
      s.blendMode = "add";
      s.tint = color;
      s.position.set(x, y);
      s.scale.set(o.scale ?? 0.3 + Math.random() * 0.4);
      s.alpha = 1;
      layer.addChild(s);
      const max = o.max ?? 40 + Math.random() * 30;
      particles.push({ s, vx: o.vx ?? 0, vy: o.vy ?? 0, life: max, max, drag: o.drag ?? 0.94, grav: o.grav ?? 0.05 });
    };

    const burst = (p: Point, colors: number[], count: number, speed: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random());
        spawn(p.x, p.y, colors[i % colors.length], { vx: Math.cos(a) * v, vy: Math.sin(a) * v, scale: 0.3 + Math.random() * 0.8 });
      }
    };

    const handle: EffectsHandle = {
      async play(spell, from, to) {
        const colors = spell.visual.colors.map(hex);
        const k = spell.visual.intensity / 10; // 0.1–1
        const selfTarget = spell.effect === "heal" || spell.effect === "shield";
        const target = selfTarget ? from : to;

        if (spell.fizzled) {
          burst(from, [0x888888, 0x555555], 25, 2);
          await wait(700);
          return;
        }

        const glyph = new Sprite(glyphTexture(spell.visual.glyph));
        glyph.anchor.set(0.5);
        glyph.position.set(from.x, from.y);
        glyph.scale.set(0.35 + k * 0.5);
        layer.addChild(glyph);

        const trail = () => spawn(glyph.x, glyph.y, colors[Math.random() < 0.5 ? 0 : 1], { vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, max: 30 });
        app.ticker.add(trail);

        if (selfTarget) {
          await gsap.to(glyph.position, { y: from.y - 80, duration: 0.6, ease: "power2.out" });
        } else {
          await gsap.to(glyph.position, {
            x: to.x,
            duration: 0.75,
            ease: "power1.in",
            onUpdate() {
              const t = (glyph.x - from.x) / (to.x - from.x || 1);
              glyph.y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 120;
            },
          });
        }
        app.ticker.remove(trail);
        glyph.destroy();
        burst(target, colors, Math.round(40 + k * 160), 4 + k * 8);
        await wait(250);
      },
    };

    (async () => {
      await app.init({ backgroundAlpha: 0, resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
      if (cancelled) {
        app.destroy(true, { children: true });
        return;
      }
      host.current?.appendChild(app.canvas);
      app.stage.addChild(layer);
      app.ticker.add((ticker) => {
        const dt = ticker.deltaTime;
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.vx *= p.drag;
          p.vy = p.vy * p.drag + p.grav * dt;
          p.s.x += p.vx * dt;
          p.s.y += p.vy * dt;
          p.life -= dt;
          p.s.alpha = Math.max(0, p.life / p.max);
          if (p.life <= 0) {
            layer.removeChild(p.s);
            pool.push(p.s);
            particles.splice(i, 1);
          }
        }
      });
      onReady(handle);
    })();

    return () => {
      cancelled = true;
      onReady(null);
      if (app.renderer) app.destroy(true, { children: true });
    };
  }, [onReady]);

  return <div ref={host} className="effects-layer" aria-hidden />;
}
