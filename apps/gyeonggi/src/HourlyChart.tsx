import { IconDroplet } from '@tabler/icons-react';
import { formatTemp, type HourlyPoint, type TempUnit } from './useWeather';
import { WeatherIcon } from './WeatherIcon';

type Props = {
  points: HourlyPoint[];
  unit: TempUnit;
  variant: 'compact' | 'full';
};

type XY = { x: number; y: number };

function buildSmoothPath(pts: XY[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  const n = pts.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    dy[i] = pts[i + 1].y - pts[i].y;
    slopes[i] = dy[i] / (dx[i] || 1);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  }

  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const mag = Math.hypot(a, b);
      if (mag > 3) {
        const scale = 3 / mag;
        tangents[i] = scale * a * slopes[i];
        tangents[i + 1] = scale * b * slopes[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i];
    const cp1x = pts[i].x + h / 3;
    const cp1y = pts[i].y + (tangents[i] * h) / 3;
    const cp2x = pts[i + 1].x - h / 3;
    const cp2y = pts[i + 1].y - (tangents[i + 1] * h) / 3;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return d;
}

export function HourlyChart({ points, unit, variant }: Props) {
  if (points.length === 0) return null;

  const isFull = variant === 'full';
  const temps = points.map(p => formatTemp(p.tempC, unit));
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(2, maxT - minT);

  const W = isFull ? 660 : 620;
  const H = isFull ? 236 : 88;
  const padX = isFull ? 36 : 28;
  const topY = isFull ? 82 : 26;
  const bottomY = isFull ? 174 : 56;
  const usableW = W - padX * 2;
  const usableH = bottomY - topY;

  const coords: XY[] = points.map((_, i) => {
    const x = points.length === 1 ? W / 2 : padX + (i / (points.length - 1)) * usableW;
    const norm = (temps[i] - minT) / span;
    const y = bottomY - norm * usableH;
    return { x, y };
  });

  const linePath = buildSmoothPath(coords);
  const areaBottom = isFull ? bottomY + 18 : bottomY + 10;
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${areaBottom} L ${coords[0].x.toFixed(1)} ${areaBottom} Z`
      : '';

  const gradId = isFull ? 'appleTempStrokeFull' : 'appleTempStrokeCompact';
  const fillId = isFull ? 'appleTempFillFull' : 'appleTempFillCompact';

  return (
    <div className="relative h-full w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="45%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity={isFull ? 0.32 : 0.26} />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {isFull && (
          <>
            <line
              x1={padX - 10}
              x2={W - padX + 10}
              y1={topY}
              y2={topY}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 5"
            />
            <line
              x1={padX - 10}
              x2={W - padX + 10}
              y1={(topY + bottomY) / 2}
              y2={(topY + bottomY) / 2}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="4 5"
            />
            <line
              x1={padX - 10}
              x2={W - padX + 10}
              y1={bottomY}
              y2={bottomY}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 5"
            />
          </>
        )}

        {isFull &&
          points.map((p, i) => {
            if (p.rainProb <= 0) return null;
            const barH = Math.max(4, (p.rainProb / 100) * 34);
            return (
              <rect
                key={`rain-${i}`}
                x={coords[i].x - 7}
                y={areaBottom - barH}
                width={14}
                height={barH}
                rx={5}
                fill="rgba(56, 189, 248, 0.25)"
              />
            );
          })}

        {coords.map((pt, i) => (
          <line
            key={`stem-${i}`}
            x1={pt.x}
            x2={pt.x}
            y1={pt.y}
            y2={areaBottom}
            stroke={i === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'}
            strokeWidth={i === 0 ? 1.5 : 1}
            strokeDasharray={i === 0 ? undefined : '2 4'}
          />
        ))}

        <path d={areaPath} fill={`url(#${fillId})`} />

        <path
          d={linePath}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={isFull ? 4.4 : 2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={isFull ? 'curve-animate' : undefined}
        />

        {coords.map((pt, i) => {
          const isNow = i === 0;
          return (
            <g key={`pt-${i}`}>
              {isNow && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isFull ? 10 : 7}
                  fill="rgba(255, 255, 255, 0.2)"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isNow ? (isFull ? 5.5 : 4) : isFull ? 4 : 3}
                fill={isNow ? '#ffffff' : '#0b1016'}
                stroke={isNow ? '#38bdf8' : '#fbbf24'}
                strokeWidth={isNow ? 2.5 : 2}
              />
              <text
                x={pt.x}
                y={pt.y - (isFull ? 16 : 10)}
                textAnchor="middle"
                fill={isNow ? '#ffffff' : 'rgba(255,255,255,0.92)'}
                fontSize={isFull ? 20 : 13}
                fontWeight={isNow ? 800 : 700}
                style={{ fontVariantNumeric: 'tabular-nums' }}>
                {temps[i]}°
              </text>
              <text
                x={pt.x}
                y={H - (isFull ? 4 : 4)}
                textAnchor="middle"
                fill={isNow ? '#38bdf8' : 'rgba(255,255,255,0.65)'}
                fontSize={isFull ? 16 : 11.5}
                fontWeight={isNow ? 700 : 600}>
                {points[i].time}
              </text>
            </g>
          );
        })}
      </svg>

      {isFull && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between"
          style={{ paddingLeft: `${(padX / W) * 100 - 2}%`, paddingRight: `${(padX / W) * 100 - 2}%` }}>
          {points.map((p, i) => (
            <div key={`icon-${i}`} className="flex w-14 flex-col items-center">
              <WeatherIcon code={p.code} isDay={p.isDay} size={26} animated={i === 0} />
              {p.rainProb >= 15 ? (
                <span className="mt-0.5 flex items-center gap-0.5 text-[13px] font-semibold tabular-nums text-[#38bdf8]">
                  <IconDroplet size={12} />
                  {p.rainProb}%
                </span>
              ) : (
                <span className="mt-0.5 h-[19px]" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
