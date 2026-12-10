import { memo } from 'react';
import { describeWmoCode } from './useWeather';

type Props = {
  code: number;
  isDay: boolean;
};

// Keep background atmospheric glow static (zero full-screen 60fps overdraw on Mali-G31)
// and animate only small, lightweight weather accents when precipitation or night stars apply.
const RAIN_DROPS = Array.from({ length: 8 }, (_, i) => ({
  left: ((i * 39 + 11) % 92) + 4,
  delay: (i * 0.37) % 1.8,
  duration: 0.95 + (i % 4) * 0.16,
  height: 30 + (i % 3) * 12,
}));

const SNOW_FLAKES = Array.from({ length: 8 }, (_, i) => ({
  left: ((i * 43 + 7) % 92) + 4,
  delay: (i * 0.61) % 4.5,
  duration: 5.5 + (i % 4) * 1.2,
  size: 5 + (i % 3) * 2,
}));

const STARS = Array.from({ length: 8 }, (_, i) => ({
  left: ((i * 37 + 13) % 90) + 5,
  top: ((i * 29 + 9) % 62) + 6,
  delay: (i * 0.71) % 3.4,
  duration: 3.2 + (i % 4) * 0.9,
  size: i % 3 === 0 ? 3 : 2,
}));

export const WeatherBackdrop = memo(function WeatherBackdrop({ code, isDay }: Props) {
  const { kind } = describeWmoCode(code, isDay);

  const primaryColor =
    kind === 'sun'
      ? 'rgba(255, 179, 64, 0.28)'
      : kind === 'partly'
        ? isDay
          ? 'rgba(56, 189, 248, 0.22)'
          : 'rgba(99, 102, 241, 0.24)'
        : kind === 'rain' || kind === 'drizzle'
          ? 'rgba(14, 165, 233, 0.26)'
          : kind === 'snow'
            ? 'rgba(186, 230, 253, 0.22)'
            : kind === 'storm'
              ? 'rgba(139, 92, 246, 0.28)'
              : kind === 'moon'
                ? 'rgba(99, 102, 241, 0.24)'
                : 'rgba(148, 163, 184, 0.18)';

  const secondaryColor =
    kind === 'sun'
      ? 'rgba(255, 94, 58, 0.18)'
      : kind === 'rain' || kind === 'storm'
        ? 'rgba(30, 64, 175, 0.24)'
        : kind === 'snow'
          ? 'rgba(56, 189, 248, 0.16)'
          : 'rgba(56, 189, 248, 0.14)';

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(circle at 82% 16%, ${primaryColor} 0%, transparent 56%), radial-gradient(circle at 14% 90%, ${secondaryColor} 0%, transparent 54%)`,
      }}>
      {/* Twinkling starfield on clear / partly cloudy nights */}
      {!isDay && (kind === 'moon' || kind === 'partly') && (
        <div className="absolute inset-0">
          {STARS.map((s, i) => (
            <span
              key={i}
              className="absolute rounded-full bg-white will-change-transform"
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: s.size,
                height: s.size,
                animation: `star-twinkle ${s.duration}s ease-in-out ${s.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Falling rain streaks */}
      {(kind === 'rain' || kind === 'drizzle' || kind === 'storm') && (
        <div className="absolute inset-0">
          {RAIN_DROPS.map((d, i) => (
            <span
              key={i}
              className="absolute top-0 w-[2px] rounded-full bg-gradient-to-b from-transparent via-[#38bdf8] to-white/80 will-change-transform"
              style={{
                left: `${d.left}%`,
                height: d.height,
                animation: `rain-fall ${d.duration}s linear ${d.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Drifting snowflakes */}
      {kind === 'snow' && (
        <div className="absolute inset-0">
          {SNOW_FLAKES.map((f, i) => (
            <span
              key={i}
              className="absolute top-0 rounded-full will-change-transform"
              style={{
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, transparent 75%)',
                animation: `snow-fall ${f.duration}s ease-in-out ${f.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
});
