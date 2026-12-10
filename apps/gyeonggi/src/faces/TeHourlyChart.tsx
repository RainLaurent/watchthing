import { describeWmoCode, formatTemp, type HourlyPoint, type TempUnit } from '../useWeather';
import { WeatherIcon } from '../WeatherIcon';

type Props = {
  points: HourlyPoint[];
  unit: TempUnit;
  variant: 'compact' | 'full';
  /** Active scrubbed hour index (0..points.length-1) */
  cursorIndex?: number;
  /** Whether the rotary dial is actively scrubbing this chart */
  active?: boolean;
  onSelectIndex?: (index: number) => void;
};

type XY = { x: number; y: number };

// Monotone cubic Hermite spline (Fritsch-Carlson) for smooth, non-overshooting oscilloscope curves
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

export function HourlyChart({
  points,
  unit,
  variant,
  cursorIndex = 0,
  active = false,
  onSelectIndex,
}: Props) {
  if (points.length === 0) return null;

  const isFull = variant === 'full';
  const clampedIdx = Math.min(points.length - 1, Math.max(0, cursorIndex));
  const temps = points.map(p => formatTemp(p.tempC, unit));
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(2, maxT - minT);

  const W = isFull ? 660 : 636;
  const H = isFull ? 228 : 84;
  const padX = isFull ? 36 : 26;
  const topY = isFull ? 76 : 25;
  const bottomY = isFull ? 168 : 54;
  const usableW = W - padX * 2;
  const usableH = bottomY - topY;

  const coords: XY[] = points.map((_, i) => {
    const x = points.length === 1 ? W / 2 : padX + (i / (points.length - 1)) * usableW;
    const norm = (temps[i] - minT) / span;
    const y = bottomY - norm * usableH;
    return { x, y };
  });

  const linePath = buildSmoothPath(coords);
  const areaBottom = isFull ? bottomY + 18 : bottomY + 8;
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${areaBottom} L ${coords[0].x.toFixed(1)} ${areaBottom} Z`
      : '';

  const fillId = isFull ? 'teOscFillFull' : 'teOscFillCompact';
  const cursorPt = coords[clampedIdx];
  const cursorData = points[clampedIdx];
  const cursorCond = describeWmoCode(cursorData.code, cursorData.isDay);

  return (
    <div className="relative h-full w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#00a3ff" stopOpacity={active ? 0.24 : 0.14} />
            <stop offset="100%" stopColor="#00a3ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal instrument coordinate lines */}
        <line
          x1={padX - 12}
          x2={W - padX + 12}
          y1={topY}
          y2={topY}
          stroke="rgba(255,255,255,0.08)"
          strokeDasharray="2 4"
        />
        <line
          x1={padX - 12}
          x2={W - padX + 12}
          y1={(topY + bottomY) / 2}
          y2={(topY + bottomY) / 2}
          stroke="rgba(255,255,255,0.05)"
          strokeDasharray="2 4"
        />
        <line
          x1={padX - 12}
          x2={W - padX + 12}
          y1={bottomY}
          y2={bottomY}
          stroke="rgba(255,255,255,0.10)"
        />

        {/* Precipitation step ticks along baseline */}
        {points.map((p, i) => {
          if (p.rainProb <= 0) return null;
          const barH = Math.max(3, (p.rainProb / 100) * (isFull ? 32 : 12));
          return (
            <rect
              key={`rain-${i}`}
              x={coords[i].x - (isFull ? 5 : 3.5)}
              y={areaBottom - barH}
              width={isFull ? 10 : 7}
              height={barH}
              rx={1}
              fill={i === clampedIdx ? 'rgba(0, 163, 255, 0.55)' : 'rgba(0, 163, 255, 0.2)'}
            />
          );
        })}

        {/* Vertical coordinate ticks */}
        {coords.map((pt, i) => (
          <line
            key={`tick-${i}`}
            x1={pt.x}
            x2={pt.x}
            y1={topY - 4}
            y2={areaBottom}
            stroke={
              i === clampedIdx
                ? active
                  ? '#00a3ff'
                  : 'rgba(0, 163, 255, 0.45)'
                : 'rgba(255,255,255,0.06)'
            }
            strokeWidth={i === clampedIdx ? 1.5 : 1}
            strokeDasharray={i === clampedIdx ? undefined : '2 4'}
          />
        ))}

        {/* Translucent area fill */}
        <path d={areaPath} fill={`url(#${fillId})`} />

        {/* Main crisp TE Ice Blue spline */}
        <path
          d={linePath}
          fill="none"
          stroke={active ? '#00a3ff' : '#38bdf8'}
          strokeWidth={isFull ? 3 : 2.2}
          strokeLinecap="square"
          strokeLinejoin="round"
        />

        {/* Horizontal crosshair at active cursor */}
        {cursorPt && (
          <line
            x1={padX - 12}
            x2={W - padX + 12}
            y1={cursorPt.y}
            y2={cursorPt.y}
            stroke={active ? 'rgba(0, 163, 255, 0.35)' : 'rgba(255, 255, 255, 0.1)'}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {/* Nodes, temperatures, time ticks, and clickable hit zones */}
        {coords.map((pt, i) => {
          const isCur = i === clampedIdx;
          return (
            <g
              key={`pt-${i}`}
              className={onSelectIndex ? 'cursor-pointer' : undefined}
              onClick={() => onSelectIndex?.(i)}>
              {/* Invisible wide hit target */}
              {onSelectIndex && (
                <rect
                  x={pt.x - usableW / Math.max(2, (points.length - 1) * 2)}
                  y={0}
                  width={usableW / Math.max(1, points.length - 1)}
                  height={H}
                  fill="transparent"
                />
              )}

              {/* Square instrument reticle for active cursor */}
              {isCur && (
                <rect
                  x={pt.x - (isFull ? 7 : 5.5)}
                  y={pt.y - (isFull ? 7 : 5.5)}
                  width={isFull ? 14 : 11}
                  height={isFull ? 14 : 11}
                  rx={1.5}
                  fill="#08090a"
                  stroke={active ? '#ff5500' : '#00a3ff'}
                  strokeWidth={2}
                />
              )}
              <rect
                x={pt.x - (isCur ? 3 : 2.5)}
                y={pt.y - (isCur ? 3 : 2.5)}
                width={isCur ? 6 : 5}
                height={isCur ? 6 : 5}
                rx={0.5}
                fill={isCur ? '#ffffff' : '#08090a'}
                stroke={isCur ? '#ffffff' : '#00a3ff'}
                strokeWidth={1.5}
              />

              {/* Temperature value */}
              <text
                x={pt.x}
                y={pt.y - (isFull ? 14 : 10)}
                textAnchor="middle"
                fill={isCur ? '#ffffff' : 'rgba(255,255,255,0.72)'}
                fontSize={isFull ? 15 : 12}
                fontFamily='ui-monospace, "SF Mono", Menlo, monospace'
                fontWeight={isCur ? 700 : 500}>
                {temps[i]}°
              </text>

              {/* Time label */}
              <text
                x={pt.x}
                y={H - (isFull ? 6 : 3)}
                textAnchor="middle"
                fill={isCur ? (active ? '#ff5500' : '#00a3ff') : 'rgba(255,255,255,0.45)'}
                fontSize={isFull ? 12.5 : 11}
                fontFamily='ui-monospace, "SF Mono", Menlo, monospace'
                fontWeight={isCur ? 700 : 500}>
                {points[i].time}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Full mode: top weather icon + rain strip + live cursor readout */}
      {isFull && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between"
          style={{ paddingLeft: `${(padX / W) * 100 - 2.2}%`, paddingRight: `${(padX / W) * 100 - 2.2}%` }}>
          {points.map((p, i) => {
            const isCur = i === clampedIdx;
            return (
              <div
                key={`icon-${i}`}
                className={`flex w-12 flex-col items-center rounded-[3px] py-0.5 ${
                  isCur ? 'bg-white/[0.08]' : ''
                }`}>
                <WeatherIcon code={p.code} isDay={p.isDay} size={20} />
                <span
                  className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                    p.rainProb >= 15 ? 'text-[#00a3ff]' : 'text-white/30'
                  }`}>
                  {p.rainProb}%
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact inline readout badge when actively scrubbing */}
      {!isFull && active && (
        <div className="pointer-events-none absolute left-2 top-0.5 flex items-center gap-2 rounded-[2px] border border-[#00a3ff]/50 bg-[#08090a]/90 px-2 py-0.5 font-mono text-[11px] text-white/90">
          <span className="font-bold text-[#00a3ff]">{cursorData.time}</span>
          <span>{formatTemp(cursorData.tempC, unit)}°{unit}</span>
          <span className="text-white/60">{cursorCond.label}</span>
          <span className="text-[#00a3ff]">降水{cursorData.rainProb}%</span>
        </div>
      )}
    </div>
  );
}
