import type { Ref } from "react";

// Simple SVG wizard. The enemy is mirrored with CSS. `state` drives the CSS animations.
export type WizardState = "idle" | "charging" | "casting" | "hit" | "defeated";

const PALETTES = {
  player: { robe: "#5b3fd6", robeDark: "#3a2697", hat: "#4a30b8", trim: "#ffd166", orb: "#9be7ff", skin: "#f2c9a0" },
  enemy: { robe: "#1f8a5b", robeDark: "#11573a", hat: "#166b46", trim: "#ff6b9a", orb: "#b6ff6b", skin: "#c9e3b0" },
};

export default function Wizard({
  side,
  state,
  ref,
}: {
  side: "player" | "enemy";
  state: WizardState;
  ref?: Ref<HTMLDivElement>;
}) {
  const c = PALETTES[side];
  return (
    <div ref={ref} className={`wizard wizard--${side} wizard--${state}`} aria-hidden>
      <div className="wizard__glow" style={{ background: `radial-gradient(circle, ${c.orb}66 0%, transparent 70%)` }} />
      <svg viewBox="0 0 120 170" className="wizard__svg">
        {/* staff */}
        <line x1="96" y1="60" x2="88" y2="165" stroke="#7a5230" strokeWidth="5" strokeLinecap="round" />
        <circle className="wizard__orb" cx="97" cy="54" r="9" fill={c.orb} />
        {/* robe */}
        <path d="M60 62 L22 165 L98 165 Z" fill={c.robe} />
        <path d="M60 62 L46 165 L22 165 Z" fill={c.robeDark} />
        <path d="M24 160 L96 160 L98 165 L22 165 Z" fill={c.trim} />
        {/* arm reaching to staff */}
        <path d="M58 88 Q78 92 92 84" stroke={c.robe} strokeWidth="11" strokeLinecap="round" fill="none" />
        <circle cx="93" cy="84" r="5.5" fill={c.skin} />
        {/* head + beard */}
        <circle cx="60" cy="56" r="15" fill={c.skin} />
        <path d="M46 60 Q60 98 74 60 Q60 70 46 60 Z" fill="#f4f1ea" />
        <circle cx="55" cy="53" r="1.8" fill="#1b1030" />
        <circle cx="66" cy="53" r="1.8" fill="#1b1030" />
        {/* hat */}
        <path d="M36 46 Q60 38 84 46 L80 50 Q60 44 40 50 Z" fill={c.hat} />
        <path d="M42 46 Q52 20 74 2 Q68 24 78 46 Z" fill={c.hat} />
        <circle cx="60" cy="30" r="2.5" fill={c.trim} />
        <circle cx="67" cy="18" r="1.8" fill={c.trim} />
      </svg>
    </div>
  );
}
