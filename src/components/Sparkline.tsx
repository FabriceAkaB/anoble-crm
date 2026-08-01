let _id = 0;

export function Sparkline({
  data,
  color = "#6c63f4",
  height = 36,
}: {
  data: number[];
  color?: string;
  height?: number;
}) {
  const series = data.length >= 2 ? data : [0, 0, 0];
  const w = 120;
  const h = height;
  const max = Math.max(...series);
  const min = Math.min(...series);
  const range = max - min || 1;
  const pad = 3;
  const pts = series.map((v, i) => {
    const x = (i / (series.length - 1)) * w;
    const y = pad + (h - pad * 2) - ((v - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });
  const line = "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L");
  const area = `${line} L${w},${h} L0,${h} Z`;
  const gid = `spark${_id++}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-9 w-full" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
