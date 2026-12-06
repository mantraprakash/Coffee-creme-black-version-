import type { SensoryMetrics } from '../data/coffeeData';

interface SensoryRadarProps {
  metrics: SensoryMetrics;
  dark?: boolean;
}

const AXES: Array<{ key: keyof SensoryMetrics; label: string }> = [
  { key: 'aroma', label: 'AROMA' },
  { key: 'acidity', label: 'ACIDITY' },
  { key: 'sweetness', label: 'SWEETNESS' },
  { key: 'body', label: 'BODY' },
  { key: 'bitterness', label: 'ROAST BITE' },
];

export function SensoryRadar({ metrics, dark = false }: SensoryRadarProps) {
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 76;

  const getPoint = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / AXES.length - Math.PI / 2;
    const r = (val / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const rings = [25, 50, 75, 100];
  const polygonPoints = AXES.map((axis, idx) => {
    const pt = getPoint(idx, metrics[axis.key]);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  const strokeGrid = dark ? 'rgba(250, 247, 242, 0.16)' : 'rgba(33, 17, 8, 0.14)';
  const labelColor = dark ? '#E6D3B8' : '#5B3E2B';
  const fillPoly = dark ? 'rgba(212, 175, 122, 0.28)' : 'rgba(198, 139, 75, 0.24)';
  const strokePoly = dark ? '#E6D3B8' : '#3B2314';

  return (
    <div className="sensory-radar">
      <svg viewBox={`0 0 ${size} ${size}`} className="sensory-radar-svg" aria-label="Sensory profile chart">
        {rings.map((ring) => {
          const pts = AXES.map((_, idx) => {
            const pt = getPoint(idx, ring);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke={strokeGrid}
              strokeWidth="1"
            />
          );
        })}

        {AXES.map((_, idx) => {
          const outer = getPoint(idx, 100);
          return (
            <line
              key={idx}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke={strokeGrid}
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill={fillPoly}
          stroke={strokePoly}
          strokeWidth="2"
          style={{ transition: 'all 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {AXES.map((axis, idx) => {
          const pt = getPoint(idx, metrics[axis.key]);
          const labelPt = getPoint(idx, 123);
          return (
            <g key={axis.key}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="3.8"
                fill={dark ? '#FAF7F2' : '#24140B'}
                stroke={dark ? '#C68B4B' : '#FAF7F2'}
                strokeWidth="1.5"
                style={{ transition: 'all 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={labelColor}
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="0.08em"
              >
                {axis.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
