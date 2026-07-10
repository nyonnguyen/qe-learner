import type { CSSProperties } from "react";

// Decorative cosmic background — deep-space gradient + twinkling stars.
// Pure CSS animation (see `.star`/`@keyframes star-twinkle` in globals.css),
// gated behind `@media (prefers-reduced-motion: no-preference)` so it never
// needs JS to respect the user's motion preference. Star positions are a
// fixed deterministic table (NOT `Math.random()` at render time) so server
// and client render identically — no hydration mismatch.
// `aria-hidden` + `pointer-events-none`: purely decorative, never part of the
// accessibility tree or interaction surface.

interface StarSpec {
  top: number; // %
  left: number; // %
  size: number; // px
  opacity: number;
  duration: number; // s
  delay: number; // s
}

// Deterministic pseudo-random table (seeded, computed once at module load —
// pure math, no Date.now()/Math.random()) so this is stable across SSR/CSR.
function buildStars(count: number): StarSpec[] {
  const stars: StarSpec[] = [];
  let seed = 1337;
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < count; i++) {
    stars.push({
      top: next() * 100,
      left: next() * 100,
      size: 1 + next() * 2,
      opacity: 0.3 + next() * 0.5,
      duration: 3 + next() * 4,
      delay: next() * 4,
    });
  }
  return stars;
}

const STARS = buildStars(60);

export function Starfield() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="cosmic-surface absolute inset-0" />
      {STARS.map((star, i) => (
        <span
          key={i}
          className="star"
          style={
            {
              top: `${star.top}%`,
              left: `${star.left}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              "--star-opacity": star.opacity,
              "--star-duration": `${star.duration}s`,
              "--star-delay": `${star.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
