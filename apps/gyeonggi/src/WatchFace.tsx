import type { ConnectionState } from '@bridgething/client';
import {
  IconChevronDown,
  IconDroplet,
  IconMapPin,
  IconRefresh,
  IconTemperature,
} from '@tabler/icons-react';
import { ConnectionDot } from './ConnectionDot';
import { Marquee } from './Marquee';
import { MOCK } from './mock';
import { MonthCalendar } from './MonthCalendar';
import { RollingDigits } from './RollingDigits';
import type { ClockState } from './useClock';
import type { Player } from './usePlayer';
import { describeWmoCode, formatTemp, type WeatherState } from './useWeather';
import { WeatherBackdrop } from './WeatherBackdrop';
import { WeatherIcon } from './WeatherIcon';

type Props = {
  clock: ClockState;
  weather: WeatherState;
  player: Player;
  conn: ConnectionState;
  onOpenApps: () => void;
  onOpenStack: () => void;
  onOpenAudio: () => void;
  onNextFace: () => void;
};

// Apple Watch style seconds ring (static SVG stroke updated 1Hz without 60fps main-thread paint transitions)
function SecondsRing({ seconds }: { seconds: string }) {
  const sec = Number(seconds) || 0;
  const r = 27;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - sec / 60);

  return (
    <div className="relative mb-1.5 grid h-[64px] w-[64px] shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full -rotate-90">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="4.5"
        />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#ff9f0a"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="font-display text-[22px] font-bold leading-none tabular-nums text-white/90">
        {seconds}
      </span>
    </div>
  );
}

export function WatchFace({
  clock,
  weather,
  player,
  conn,
  onOpenApps,
  onOpenStack,
  onOpenAudio,
  onNextFace,
}: Props) {
  const w = weather.data;
  const cond = w ? describeWmoCode(w.code, w.isDay) : null;
  const secTick = Number(clock.seconds) % 2 === 0;

  const rangeSpan = w ? Math.max(1, w.highC - w.lowC) : 1;
  const currentPct = w
    ? Math.min(100, Math.max(0, ((w.tempC - w.lowC) / rangeSpan) * 100))
    : 50;

  return (
    <div className="watch-face-enter relative flex h-full w-full overflow-hidden bg-black px-6 py-5 select-none">
      {/* Live GPU-accelerated weather sky animations */}
      <WeatherBackdrop code={w?.code ?? 2} isDay={w?.isDay ?? true} />

      {/* Full-Height 2-Column Apple Watch Bold Layout */}
      <div className="relative z-10 grid h-full w-full grid-cols-[1.48fr_1fr] gap-5">
        {/* Left Column: Giant Date + Massive Rolling Clock + Big Weather Card */}
        <div className="flex min-h-0 flex-col justify-between">
          {/* Bold Date & Location Header */}
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-[26px] font-bold tracking-tight text-[#ff453a]">
                {clock.weekday}
              </span>
              <span className="font-display text-[26px] font-semibold tracking-tight text-white/90">
                {clock.dateShort}
              </span>
            </div>

            {player.track ? (
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex max-w-[205px] items-center gap-2 rounded-full border border-white/15 bg-white/[0.1] py-1 pl-2 pr-3 active:scale-95">
                <span className="flex h-3.5 items-end gap-[2px]">
                  <span
                    className="h-full w-[3px] origin-bottom rounded-full bg-[#30d158]"
                    style={{ animation: 'eq-bar 0.9s ease-in-out infinite' }}
                  />
                  <span
                    className="h-full w-[3px] origin-bottom rounded-full bg-[#30d158]"
                    style={{ animation: 'eq-bar 0.7s ease-in-out 0.2s infinite' }}
                  />
                  <span
                    className="h-full w-[3px] origin-bottom rounded-full bg-[#30d158]"
                    style={{ animation: 'eq-bar 1.1s ease-in-out 0.4s infinite' }}
                  />
                </span>
                <Marquee
                  text={player.track.title}
                  className="text-[15px] font-semibold text-white"
                />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={weather.refresh}
                  className="flex items-center gap-1.5 rounded-full bg-white/[0.09] px-3 py-1 text-[16px] font-medium text-white/85 active:scale-95">
                  <IconMapPin size={16} stroke={2.2} className="text-[#38bdf8]" />
                  <span>{w?.location ?? '多伦多'}</span>
                  {weather.loading && (
                    <IconRefresh size={14} className="animate-spin text-white/60" />
                  )}
                </button>
                {!MOCK && <ConnectionDot conn={conn} />}
              </div>
            )}
          </div>

          {/* Massive Apple Watch Clock with Rolling Digits + Animated Seconds Ring */}
          <div className="flex items-end justify-between px-0.5 py-1">
            <div className="flex items-baseline font-display leading-[0.86] tabular-nums">
              <RollingDigits
                value={clock.hours}
                className="text-[146px] font-bold tracking-[-0.055em] text-white"
              />
              <span
                className="mx-0.5 -translate-y-3 text-[118px] font-normal text-white transition-opacity duration-300"
                style={{ opacity: secTick ? 0.95 : 0.28 }}>
                :
              </span>
              <RollingDigits
                value={clock.minutes}
                className="text-[146px] font-bold tracking-[-0.055em] text-white"
              />
            </div>

            <SecondsRing seconds={clock.seconds} />
          </div>

          {/* Large, Ultra-Glanceable Apple Weather Complication Card */}
          <div
            onClick={onOpenStack}
            className="flex cursor-pointer flex-col justify-between rounded-[30px] border border-white/12 bg-[#12151a]/88 px-5 py-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.98]">
            {w && cond ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white/[0.09]">
                      <WeatherIcon code={w.code} isDay={w.isDay} size={46} animated />
                    </div>

                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          weather.toggleUnit();
                        }}
                        className="font-display text-[78px] font-bold leading-[0.88] tracking-[-0.045em] text-white tabular-nums">
                        {formatTemp(w.tempC, weather.unit)}°
                      </button>
                      <span className="mt-1 text-[20px] font-semibold text-white/50">
                        {weather.unit}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end text-right">
                    <span className="font-display text-[26px] font-bold leading-tight text-white">
                      {cond.label}
                    </span>
                    <span className="mt-1 text-[17px] font-semibold tabular-nums text-[#38bdf8]">
                      {w.rainProb > 0 ? `降水 ${w.rainProb}%` : `湿度 ${w.humidity}%`}
                    </span>
                  </div>
                </div>

                {/* Big High / Low Gradient Bar */}
                <div className="mt-4 flex items-center gap-3 text-[19px] font-semibold tabular-nums">
                  <span className="w-10 text-right text-white/60">
                    {formatTemp(w.lowC, weather.unit)}°
                  </span>
                  <div className="relative h-2.5 flex-1 rounded-full bg-white/12">
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{
                        background:
                          'linear-gradient(90deg, #38bdf8 0%, #34d399 45%, #fbbf24 80%, #fb923c 100%)',
                      }}
                    />
                    <span
                      className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
                      style={{ left: `${currentPct}%` }}
                    />
                  </div>
                  <span className="w-10 text-white">{formatTemp(w.highC, weather.unit)}°</span>
                </div>

                {/* Big Metrics + Animated Hourly Curve Trigger */}
                <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-[16px] font-medium tabular-nums text-white/75">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <IconTemperature size={17} className="text-[#fb923c]" />
                      体感 {formatTemp(w.feelsLikeC, weather.unit)}°
                    </span>
                    <span className="flex items-center gap-1">
                      <IconDroplet size={17} className="text-[#38bdf8]" />
                      {w.humidity}%
                    </span>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-0.5 text-[14px] font-semibold text-white/90">
                    <span>逐时曲线</span>
                    <IconChevronDown size={15} />
                  </span>
                </div>
              </>
            ) : (
              <div className="flex h-[156px] flex-col items-center justify-center gap-2.5">
                <IconRefresh
                  size={30}
                  className={`text-white/60 ${weather.loading ? 'animate-spin' : ''}`}
                />
                <div className="text-[18px] font-semibold text-white/80">
                  {weather.loading ? '正在同步多伦多天气...' : weather.error || '暂无天气数据'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Full-Height Large Apple Calendar */}
        <MonthCalendar
          year={clock.year}
          month={clock.month}
          today={clock.day}
          onNextFace={onNextFace}
          onOpenApps={onOpenApps}
        />
      </div>
    </div>
  );
}
