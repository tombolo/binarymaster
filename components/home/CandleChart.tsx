const CANDLES = [
  { o: 60, c: 75, h: 80, l: 55, up: true },
  { o: 75, c: 68, h: 78, l: 62, up: false },
  { o: 68, c: 82, h: 86, l: 65, up: true },
  { o: 82, c: 78, h: 88, l: 74, up: false },
  { o: 78, c: 91, h: 95, l: 75, up: true },
  { o: 91, c: 85, h: 94, l: 80, up: false },
  { o: 85, c: 96, h: 100, l: 82, up: true },
  { o: 96, c: 88, h: 99, l: 84, up: false },
  { o: 88, c: 102, h: 107, l: 85, up: true },
  { o: 102, c: 97, h: 108, l: 93, up: false },
  { o: 97, c: 115, h: 118, l: 94, up: true },
  { o: 115, c: 108, h: 119, l: 104, up: false },
];

export function CandleChart() {
  const H = 120;
  const W = 300;
  const pad = 8;
  const cw = 18;
  const gap = 7;
  const max = 120;
  const min = 50;
  const scale = (v: number) => H - pad - ((v - min) / (max - min)) * (H - 2 * pad);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a0f1e" />
          <stop offset="100%" stopColor="#060b18" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#bgGrad)" rx="8" />
      {[0.25, 0.5, 0.75].map((t, i) => (
        <line key={i} x1={0} y1={H * t} x2={W} y2={H * t} stroke="#ffffff08" strokeWidth="1" />
      ))}
      {CANDLES.map((c, i) => {
        const x = pad + i * (cw + gap);
        const bodyTop = scale(Math.max(c.o, c.c));
        const bodyBot = scale(Math.min(c.o, c.c));
        const color = c.up ? "#00e5a0" : "#ff4d6d";
        return (
          <g key={i}>
            <line x1={x + cw / 2} y1={scale(c.h)} x2={x + cw / 2} y2={scale(c.l)} stroke={color} strokeWidth="1.5" />
            <rect x={x} y={bodyTop} width={cw} height={Math.max(bodyBot - bodyTop, 2)} fill={color} opacity="0.9" rx="1" />
          </g>
        );
      })}
      <line x1={0} y1={scale(108)} x2={W} y2={scale(108)} stroke="#00e5a0" strokeWidth="1" strokeDasharray="4 3" opacity="0.6" />
    </svg>
  );
}
