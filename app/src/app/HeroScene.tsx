// Animated hero: a Rooya fleet car cruising through the city toward Rooya Central.
const towers = [62, 104, 78, 132, 90, 150, 70, 118, 96, 140, 84, 112, 66, 126];

// Two identical copies side by side so the strip loops seamlessly at -50%.
const blocks = [...towers, ...towers].map((h, i) => ({ h, w: 40 + (((i % towers.length) * 17) % 24) }));
const skylineWidth = blocks.reduce((sum, b) => sum + b.w + 8, 0);
const skylineRects = blocks.map((b, i) => ({ ...b, x: blocks.slice(0, i).reduce((sum, p) => sum + p.w + 8, 0) }));

function Skyline({ className }: { className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${skylineWidth} 160`} preserveAspectRatio="none" aria-hidden="true">
      {skylineRects.map((b, i) => <rect key={i} x={b.x} y={160 - b.h} width={b.w} height={b.h} rx="2" />)}
    </svg>
  );
}

function Wheel({ cx }: { cx: number }) {
  return (
    <g transform={`translate(${cx} 122)`}>
      <circle r="27" fill="#0a1117" />
      <circle r="27" fill="none" stroke="#1d2a33" strokeWidth="3" />
      <g className="hero-wheel">
        <circle r="18" fill="url(#rim)" />
        {[0, 72, 144, 216, 288].map((a) => <rect key={a} x="-2" y="-17" width="4" height="15" rx="2" fill="#dfe8ee" transform={`rotate(${a})`} />)}
        <circle r="5" fill="#c7fa37" />
      </g>
    </g>
  );
}

export default function HeroScene() {
  return (
    <div className="hero-scene" aria-hidden="true">
      <div className="hero-glow" />
      <div className="hero-skyline far"><Skyline className="track" /></div>
      <div className="hero-skyline near"><Skyline className="track" /></div>
      <div className="hero-road"><i /></div>

      <div className="hero-car">
        <span className="hero-streak s1" /><span className="hero-streak s2" /><span className="hero-streak s3" />
        <svg viewBox="0 24 560 136">
          <defs>
            <linearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3a8fa3" />
              <stop offset="0.35" stopColor="#14556a" />
              <stop offset="1" stopColor="#082a38" />
            </linearGradient>
            <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2f5c76" />
              <stop offset="1" stopColor="#071722" />
            </linearGradient>
            <radialGradient id="rim"><stop offset="0" stopColor="#5b6f7c" /><stop offset="1" stopColor="#1b2730" /></radialGradient>
            <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#f4ffd0" stopOpacity="0.55" />
              <stop offset="1" stopColor="#f4ffd0" stopOpacity="0" />
            </linearGradient>
            <filter id="soft"><feGaussianBlur stdDeviation="6" /></filter>
          </defs>
          <ellipse className="hero-underglow" cx="216" cy="150" rx="190" ry="10" fill="#c7fa37" filter="url(#soft)" />
          <path className="hero-beam" d="M408 86 L560 58 L560 124 Z" fill="url(#beam)" />
          {/* body */}
          <path d="M20 102 C20 88 28 80 44 78 L122 72 C142 54 170 38 202 34 L262 32 C292 32 314 44 338 66 L384 74 C400 77 410 86 412 98 L414 112 C414 118 410 122 404 122 L354 122 A27 27 0 0 0 300 122 L133 122 A27 27 0 0 0 79 122 L30 122 C24 122 20 118 20 112 Z" fill="url(#paint)" />
          {/* glasshouse */}
          <path d="M140 74 C158 56 180 44 206 41 L232 40 L232 74 Z" fill="url(#glass)" />
          <path d="M240 40 L260 40 C284 40 302 50 322 72 L240 74 Z" fill="url(#glass)" />
          <path d="M168 66 L196 46 L206 46 L178 70 Z" fill="#fff" opacity="0.14" />
          <path d="M262 46 L276 46 L256 72 L246 72 Z" fill="#fff" opacity="0.1" />
          {/* chrome line, livery, details */}
          <path d="M126 76 L340 74" stroke="#cfe3ea" strokeWidth="1.5" opacity="0.55" />
          <path d="M34 98 L408 92 L408 100 L34 106 Z" fill="#c7fa37" />
          <text x="186" y="90" fill="#eaf6fa" fontSize="13" fontWeight="800" letterSpacing="3">ROOYA</text>
          <path d="M236 76 L236 116" stroke="#06202b" strokeWidth="1.5" opacity="0.7" />
          <rect x="200" y="80" width="14" height="3" rx="1.5" fill="#cfe3ea" opacity="0.7" />
          <rect x="270" y="80" width="14" height="3" rx="1.5" fill="#cfe3ea" opacity="0.7" />
          <path d="M318 64 L332 62 L334 72 L320 72 Z" fill="#0b2531" />
          <path className="hero-headlight" d="M392 80 L410 86 L408 92 L390 88 Z" fill="#f4ffe0" />
          <path d="M20 90 L32 88 L32 98 L20 100 Z" fill="#ff3b30" />
          <Wheel cx={106} />
          <Wheel cx={327} />
        </svg>
      </div>

      <div className="hero-chip vz"><b>Vision Zero</b><span>Zero crashes · Zero harm</span></div>
      <div className="hero-chip dest">
        <span>Next stop</span><b>Rooya Central</b>
        <div className="hero-progress"><i /></div>
      </div>
    </div>
  );
}
