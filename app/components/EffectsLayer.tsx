"use client";

import { useEffect, useRef } from "react";
import { SpellEngine, type PlayOptions, type Point } from "./spell-engine";
import type { SpellResult } from "../../lib/game";

// Full-screen, see-through WebGL layer for spell effects. Clicks pass through it.
// Loaded with next/dynamic (ssr: false) because PixiJS needs the browser.

export type { Point, PlayOptions };
export interface EffectsHandle {
  play(spell: SpellResult, from: Point, to: Point, opts: PlayOptions): Promise<void>;
}

export default function EffectsLayer({ onReady }: { onReady: (h: EffectsHandle | null) => void }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let engine: SpellEngine | null = null;
    let cancelled = false;
    SpellEngine.create(host.current!).then((e) => {
      if (cancelled) return e.destroy();
      engine = e;
      onReady({ play: (spell, from, to, opts) => e.play(spell, from, to, opts) });
    });
    return () => {
      cancelled = true;
      onReady(null);
      engine?.destroy();
    };
  }, [onReady]);

  return <div ref={host} className="effects-layer" aria-hidden />;
}
