"use client";

// The garland is one swag drawn once and repeated across the screen.
const TILE_WIDTH = 240;
const TILE_COUNT = 18; // enough for screens up to ~4000px wide

// Height of the branch at position t (0..1) along one swag.
const swagY = (t: number) => 4 + 80 * t * (1 - t);

// Repeatable "random" number, so the needles look natural but are identical on every render.
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// Pine needles as three path strings, one per shade of green.
const NEEDLES = [0, 1, 2].map((shade) => {
  let path = "";
  for (let i = shade; i <= 150; i += 3) {
    const t = i / 150;
    const x = t * TILE_WIDTH;
    const y = swagY(t);
    for (const side of [-1, 1]) {
      const angle = side * (0.5 + noise(i + side) * 1.1);
      const length = 7 + noise(i * 3 + side) * 7;
      path += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(angle) * length).toFixed(1)} ${(Math.sin(angle) * length).toFixed(1)}`;
    }
  }
  return path;
});

const LIGHTS = [0.1, 0.38, 0.62, 0.9];
const BAUBLES = [0.25, 0.75];

function GarlandTile() {
  return (
    <svg viewBox={`0 -5 ${TILE_WIDTH} 56`} className="w-[150px] md:w-[220px] h-auto shrink-0 overflow-visible">
      <g strokeWidth="1.6" strokeLinecap="round" fill="none">
        <path d={NEEDLES[0]} stroke="#1F4D2B" />
        <path d={NEEDLES[1]} stroke="#2F6B3A" />
        <path d={NEEDLES[2]} stroke="#4C8B4A" />
      </g>

      {BAUBLES.map((t) => (
        <g key={t} transform={`translate(${t * TILE_WIDTH} ${swagY(t)})`}>
          <path d="M0 0V9" stroke="#C9A227" strokeWidth="1" />
          <circle cy="16" r="7.5" fill="#B40417" />
          <circle cx="-2.5" cy="13.5" r="2" fill="#ffffff" opacity="0.55" />
          <rect x="-2.5" y="7" width="5" height="3" fill="#C9A227" />
        </g>
      ))}

      {LIGHTS.map((t, i) => (
        <g key={t} transform={`translate(${t * TILE_WIDTH} ${swagY(t) + 5})`}>
          <g className="motion-safe:animate-pulse" style={{ animationDelay: `${i * 0.45}s` }}>
            <circle r="6" fill="#FFD76A" opacity="0.35" />
            <circle r="3" fill="#FFC83D" />
          </g>
        </g>
      ))}

      {/* Bow where two swags meet */}
      <g transform="translate(0 4)" fill="#B40417">
        <path d="M0 0C-8-9-17-6-15 1C-13 7-6 5 0 0Z" />
        <path d="M0 0C8-9 17-6 15 1C13 7 6 5 0 0Z" />
        <path d="M-1 1L-8 17L-4 15L-1 19L2 2Z" />
        <path d="M1 1L8 17L4 15L1 19L-2 2Z" />
        <circle r="3.2" fill="#8F0312" />
      </g>
    </svg>
  );
}

/** A decorative strip shown under the home page ticker. */
export default function FestiveGarland() {
  return (
    <div aria-hidden="true" className="w-full bg-white">
      <div className="flex justify-center overflow-hidden pb-1">
        {Array.from({ length: TILE_COUNT }, (_, i) => (
          <GarlandTile key={i} />
        ))}
      </div>
    </div>
  );
}
