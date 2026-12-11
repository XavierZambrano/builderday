import { ImageResponse } from "next/og";

// Link preview image (1200×630), drawn from the same art as the arena.
// Generated at build time, so it's frozen like the submission preview.

export const alt = "Wizard Duel — Cast anything. Two wizards duel under the glowing Arbiter.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAL = {
  player: { robe: "#5b3fd6", robeDark: "#3a2697", hat: "#4a30b8", trim: "#ffd166", orb: "#9be7ff", skin: "#f2c9a0" },
  enemy: { robe: "#1f8a5b", robeDark: "#11573a", hat: "#166b46", trim: "#ff6b9a", orb: "#b6ff6b", skin: "#c9e3b0" },
};

function wizardSvg(side: "player" | "enemy") {
  const c = PAL[side];
  const flip = side === "enemy" ? ' transform="translate(120 0) scale(-1 1)"' : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 170"><g${flip}>
<line x1="96" y1="60" x2="88" y2="165" stroke="#7a5230" stroke-width="5" stroke-linecap="round"/>
<circle cx="97" cy="54" r="9" fill="${c.orb}"/>
<path d="M60 62 L22 165 L98 165 Z" fill="${c.robe}"/><path d="M60 62 L46 165 L22 165 Z" fill="${c.robeDark}"/>
<path d="M24 160 L96 160 L98 165 L22 165 Z" fill="${c.trim}"/>
<path d="M58 88 Q78 92 92 84" stroke="${c.robe}" stroke-width="11" stroke-linecap="round" fill="none"/>
<circle cx="93" cy="84" r="5.5" fill="${c.skin}"/><circle cx="60" cy="56" r="15" fill="${c.skin}"/>
<path d="M46 60 Q60 98 74 60 Q60 70 46 60 Z" fill="#f4f1ea"/>
<circle cx="55" cy="53" r="1.8" fill="#1b1030"/><circle cx="66" cy="53" r="1.8" fill="#1b1030"/>
<path d="M36 46 Q60 38 84 46 L80 50 Q60 44 40 50 Z" fill="${c.hat}"/><path d="M42 46 Q52 20 74 2 Q68 24 78 46 Z" fill="${c.hat}"/>
<circle cx="60" cy="30" r="2.5" fill="${c.trim}"/><circle cx="67" cy="18" r="1.8" fill="${c.trim}"/></g></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Cinzel from Google Fonts; falls back to the default font if the fetch fails. */
async function loadCinzel(): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Cinzel:wght@900&text=WIZARDUELCASTNYHG.wizarduelcastnyhg")).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 197) % 1200,
  y: (i * 113) % 400,
  r: i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : 1.5,
}));

export default async function Image() {
  const cinzel = await loadCinzel();
  const display = cinzel ? "Cinzel" : "serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(180deg, #05030f 0%, #120a35 45%, #2a1456 75%, #3b1a5e 100%)",
          fontFamily: display,
        }}
      >
        {STARS.map((s, i) => (
          <div key={i} style={{ position: "absolute", left: s.x, top: s.y, width: s.r, height: s.r, borderRadius: 9, background: "#fff", opacity: 0.8 }} />
        ))}

        {/* moon */}
        <div style={{ position: "absolute", right: 90, top: 50, width: 90, height: 90, borderRadius: 90, background: "radial-gradient(circle at 35% 35%, #fffbea, #f5e6b8 55%, #d9c28a)", boxShadow: "0 0 60px 20px rgba(255,240,200,0.2)" }} />

        {/* the Arbiter: halo, rays, ring, motes, orb */}
        <div style={{ position: "absolute", left: 380, top: -150, width: 440, height: 440, borderRadius: 440, background: "radial-gradient(circle, rgba(255,170,80,0.65) 0%, rgba(255,140,50,0.25) 34%, rgba(255,120,40,0.07) 55%, transparent 70%)" }} />
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: 598, top: -46, width: 4, height: 240, background: "linear-gradient(180deg, transparent, rgba(255,205,130,0.7) 25%, transparent 44%, transparent 56%, rgba(255,205,130,0.7) 75%, transparent)", transform: `rotate(${i * 20}deg)` }} />
        ))}
        <div style={{ position: "absolute", left: 525, top: -1, width: 150, height: 150, borderRadius: 150, border: "2px solid rgba(255,214,150,0.6)", boxShadow: "0 0 20px rgba(255,150,60,0.55), inset 0 0 20px rgba(255,150,60,0.35)" }} />
        {[[515, 30], [680, 58], [548, 136], [664, 8], [600, -6]].map(([x, y], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 8, height: 8, borderRadius: 8, background: "#fff3d6", boxShadow: "0 0 12px 4px rgba(255,150,60,0.9)" }} />
        ))}
        <div style={{ position: "absolute", left: 547, top: 21, width: 106, height: 106, borderRadius: 106, background: "radial-gradient(circle at 40% 36%, #fffaf0 0%, #ffd79a 22%, #ff9a45 52%, #e2571d 82%, #b33a10 100%)", boxShadow: "0 0 40px 12px rgba(255,150,60,0.85), 0 0 120px 40px rgba(255,150,60,0.4)" }} />

        {/* ground */}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 150, background: "linear-gradient(180deg, #1c0f3d 0%, #07041a 100%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 148, height: 4, background: "linear-gradient(90deg, transparent, #c4b5fd, #9be7ff, #c4b5fd, transparent)", boxShadow: "0 0 24px 6px rgba(139,92,246,0.7)" }} />

        {/* spell mid-flight: a comet with a glowing trail */}
        <div style={{ position: "absolute", left: 300, top: 335, width: 560, height: 70, borderRadius: 70, background: "linear-gradient(90deg, transparent, rgba(255,120,30,0.25) 30%, rgba(255,180,70,0.75) 85%, rgba(255,240,200,0.95))", transform: "rotate(-8deg)" }} />
        <div style={{ position: "absolute", left: 780, top: 290, width: 150, height: 150, borderRadius: 150, background: "radial-gradient(circle, rgba(255,230,160,0.95) 0%, rgba(255,140,40,0.6) 40%, transparent 70%)" }} />
        <div style={{ position: "absolute", left: 808, top: 307, fontSize: 88, display: "flex", transform: "rotate(90deg)" }}>🔥</div>
        {[[420, 365], [520, 335], [600, 380], [690, 335], [740, 385]].map(([x, y], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 10, height: 10, borderRadius: 10, background: "#ffd166", boxShadow: "0 0 12px 4px rgba(255,180,60,0.9)" }} />
        ))}

        {/* wizards */}
        <img src={wizardSvg("player")} width={160} height={227} style={{ position: "absolute", left: 110, bottom: 146 }} />
        <img src={wizardSvg("enemy")} width={160} height={227} style={{ position: "absolute", right: 110, bottom: 146 }} />

        {/* title */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 166, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ fontSize: 30, letterSpacing: 10, color: "#c4b5fd", textTransform: "uppercase" }}>Wizard Duel</div>
          <div style={{ fontSize: 84, color: "#ffffff", lineHeight: 1, marginTop: 6, textShadow: "0 0 40px rgba(139,92,246,0.9)" }}>Cast anything.</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: cinzel ? [{ name: "Cinzel", data: cinzel, style: "normal", weight: 900 }] : undefined,
    },
  );
}
