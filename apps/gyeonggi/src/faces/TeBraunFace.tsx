import type { ConnectionState } from '@bridgething/client';
import { IconRefresh } from '@tabler/icons-react';
import { ConnectionDot } from '../ConnectionDot';
import { Marquee } from '../Marquee';
import { MOCK } from '../mock';
import type { ClockState } from '../useClock';
import type { Player } from '../usePlayer';
import { describeWmoCode, formatTemp, type WeatherState } from '../useWeather';
import { WeatherIcon } from '../WeatherIcon';
import { HourlyChart } from './TeHourlyChart';
import { MonthCalendar } from './TeMonthCalendar';

export type HomeFocus = 'clock' | 'weather' | 'calendar';

type Props = {
  clock: ClockState;
  weather: WeatherState;
  player: Player;
  conn: ConnectionState;
  focus: HomeFocus;
  hourCursor: number;
  monthOffset: number;
  onSetFocus: (focus: HomeFocus) => void;
  onSetHourCursor: (index: number) => void;
  onResetMonth: () => void;
  onOpenApps: () => void;
  onOpenStack: () => void;
  onOpenAudio: () => void;
  onNextFace: () => void;
};

const LED_SEGMENTS = 20;

function SegmentedTempBar({
  lowC,
  highC,
  currentC,
  unit,
}: {
  lowC: number;
  highC: number;
  currentC: number;
  unit: 'C' | 'F';
}) {
  const span = Math.max(1, highC - lowC);
  const ratio = Math.min(1, Math.max(0, (currentC - lowC) / span));
  const activeIdx = Math.min(LED_SEGMENTS - 1, Math.round(ratio * (LED_SEGMENTS - 1)));

  const segColor = (i: number) => {
    const t = i / (LED_SEGMENTS - 1);
    if (t < 0.35) return '#00a3ff';
    if (t < 0.65) return '#00d26a';
    if (t < 0.85) return '#ffb800';
    return '#ff5500';
  };

  return (
    <div className="mt-2.5 flex items-center gap-2 font-mono text-[12px] tabular-nums">
      <span className="w-7 text-right text-white/50">{formatTemp(lowC, unit)}°</span>
      <div className="grid flex-1 grid-cols-20 gap-[2px]">
        {Array.from({ length: LED_SEGMENTS }, (_, i) => {
          const isCurrent = i === activeIdx;
          const isFilled = i <= activeIdx;
          return (
            <span
              key={i}
              className="h-2.5 rounded-[1px]"
              style={{
                background: isCurrent ? '#ffffff' : isFilled ? segColor(i) : '#1e2227',
                opacity: isCurrent ? 1 : isFilled ? 0.85 : 1,
              }}
            />
          );
        })}
      </div>
      <span className="w-7 text-white/90">{formatTemp(highC, unit)}°</span>
    </div>
  );
}

function SecondRuler({ seconds }: { seconds: number }) {
  return (
    <div className="mt-2 flex items-end justify-between gap-[2px]" aria-hidden>
      {Array.from({ length: 60 }, (_, i) => {
        const isMajor = i % 5 === 0;
        const isHead = i === seconds;
        const isPast = i < seconds;
        return (
          <span
            key={i}
            className="w-[3px] rounded-[0.5px] transition-colors duration-75"
            style={{
              height: isHead ? 14 : isMajor ? 10 : 6,
              background: isHead ? '#ffffff' : isPast ? '#ff5500' : isMajor ? '#363c44' : '#1e2227',
            }}
          />
        );
      })}
    </div>
  );
}

export function WatchFace({
  clock,
  weather,
  player,
  conn,
  focus,
  hourCursor,
  monthOffset,
  onSetFocus,
  onSetHourCursor,
  onResetMonth,
  onOpenApps,
  onOpenStack,
  onOpenAudio,
  onNextFace,
}: Props) {
  const w = weather.data;
  const cond = w ? describeWmoCode(w.code, w.isDay) : null;
  const secNum = Number(clock.seconds) || 0;
  const secTick = secNum % 2 === 0;

  const keyTabs: Array<{
    num: string;
    label: string;
    color: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      num: '01',
      label: '时钟',
      color: '#ff5500',
      active: focus === 'clock',
      onClick: () => onSetFocus('clock'),
    },
    {
      num: '02',
      label: '天气',
      color: '#00a3ff',
      active: focus === 'weather',
      onClick: () => onSetFocus('weather'),
    },
    {
      num: '03',
      label: '日历',
      color: '#ffb800',
      active: focus === 'calendar',
      onClick: () => onSetFocus('calendar'),
    },
    {
      num: '04',
      label: 'APP',
      color: '#00d26a',
      active: false,
      onClick: onOpenApps,
    },
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#08090a] px-5 pb-3.5 pt-2.5 select-none">
      {/* Top TE Hardware-Aligned 1-4 Key Strip + Status */}
      <div className="relative z-10 flex h-8 shrink-0 items-center gap-2">
        <div className="grid grid-cols-4 gap-1.5">
          {keyTabs.map(tab => (
            <button
              key={tab.num}
              type="button"
              onClick={tab.onClick}
              className="relative flex h-7 w-[92px] items-center justify-between rounded-[3px] border px-2 font-mono text-[11px] font-semibold tracking-wider transition-colors duration-100"
              style={{
                borderColor: tab.active ? tab.color : '#23272c',
                background: tab.active ? `${tab.color}22` : '#101214',
                color: tab.active ? '#ffffff' : 'rgba(255,255,255,0.58)',
              }}>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-[1px]"
                  style={{ background: tab.color, opacity: tab.active ? 1 : 0.7 }}
                />
                <span>{tab.num}</span>
              </span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Mini Now Playing instrument ticker when audio is active */}
        {player.track && (
          <button
            type="button"
            onClick={onOpenAudio}
            className="ml-1 flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[3px] border border-[#00d26a]/40 bg-[#101214] px-2 transition-colors active:bg-[#171a1e]">
            <span className="h-2 w-2 shrink-0 bg-[#00d26a]" />
            <Marquee
              text={player.track.title}
              className="font-mono text-[11px] font-medium text-white/90"
            />
          </button>
        )}

        <div className="ml-auto flex items-center gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={onNextFace}
            className="flex h-7 items-center gap-1 rounded-[3px] border border-[#23272c] bg-[#101214] px-2 text-white/75 active:border-[#ff5500]">
            <span className="text-[#ff5500]">M</span>
            <span>表盘</span>
          </button>
          <button
            type="button"
            onClick={weather.refresh}
            className="flex h-7 items-center gap-1.5 rounded-[3px] border border-[#23272c] bg-[#101214] px-2 text-white/70 active:border-white/50">
            <span className="text-[#00a3ff]">LOC</span>
            <span className="max-w-[68px] truncate text-white/90">
              {w?.location ?? '多伦多'}
            </span>
            {weather.loading && <IconRefresh size={11} className="animate-spin text-[#00a3ff]" />}
          </button>
          {!MOCK && <ConnectionDot conn={conn} />}
        </div>
      </div>

      {/* Middle Precision Instrument Grid: Left (Clock + Weather) | Right (Braun Calendar) */}
      <div className="relative z-10 my-2.5 grid min-h-0 flex-1 grid-cols-[1.52fr_1fr] gap-3">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col justify-between gap-2.5">
          {/* Braun / TE Clock Instrument Panel */}
          <div
            onClick={() => onSetFocus('clock')}
            className={`flex flex-1 cursor-pointer flex-col justify-between rounded-[4px] border bg-[#101214] px-4 py-2.5 transition-colors duration-100 ${
              focus === 'clock' ? 'border-[#ff5500]' : 'border-[#23272c]'
            }`}>
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em]">
              <span className="text-white/50">
                <span className="font-bold text-[#ff5500]">{clock.weekday}</span> · {clock.dateShort}
              </span>
              <span className="text-white/35">
                {clock.tzIana ? clock.tzIana.split('/').pop()?.toUpperCase() : 'TORONTO'} · 24H
              </span>
            </div>

            <div className="flex items-end justify-between">
              <div className="flex items-baseline font-display leading-[0.88] tabular-nums">
                <span className="text-[106px] font-semibold tracking-[-0.05em] text-white">
                  {clock.hours}
                </span>
                <span
                  className="mx-0.5 -translate-y-2 text-[88px] font-light text-[#ff5500] transition-opacity duration-150"
                  style={{ opacity: secTick ? 1 : 0.25 }}>
                  :
                </span>
                <span className="text-[106px] font-semibold tracking-[-0.05em] text-white">
                  {clock.minutes}
                </span>
              </div>

              <div className="mb-1 flex flex-col items-end font-mono">
                <span className="text-[10px] uppercase tracking-[0.12em] text-white/40">SEC</span>
                <span className="text-[28px] font-bold leading-none tabular-nums text-[#ff5500]">
                  {clock.seconds}
                </span>
              </div>
            </div>

            <SecondRuler seconds={secNum} />
          </div>

          {/* TE Weather Telemetry Panel */}
          <div
            onClick={() => onSetFocus('weather')}
            className={`flex cursor-pointer flex-col justify-between rounded-[4px] border bg-[#101214] px-4 py-2.5 transition-colors duration-100 ${
              focus === 'weather' ? 'border-[#00a3ff]' : 'border-[#23272c]'
            }`}>
            {w && cond ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[3px] border border-[#23272c] bg-[#08090a]">
                      <WeatherIcon code={w.code} isDay={w.isDay} size={26} />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          weather.toggleUnit();
                        }}
                        className="font-mono text-[44px] font-bold leading-none tracking-[-0.04em] text-white tabular-nums">
                        {formatTemp(w.tempC, weather.unit)}°
                      </button>
                      <span className="font-mono text-[13px] font-semibold text-[#00a3ff]">
                        {weather.unit}
                      </span>
                    </div>
                    <div className="ml-1 flex flex-col">
                      <span className="text-[15px] font-semibold text-white">{cond.label}</span>
                      <span className="font-mono text-[11px] text-[#00a3ff]">
                        RAIN {String(w.rainProb).padStart(2, '0')}%
                      </span>
                    </div>
                  </div>

                  {/* Engineering 3-row telemetry block */}
                  <div className="grid grid-cols-3 gap-2 border-l border-[#23272c] pl-3 font-mono text-[11px] tabular-nums">
                    <div className="flex flex-col">
                      <span className="text-white/35">FEEL</span>
                      <span className="font-semibold text-white/90">
                        {formatTemp(w.feelsLikeC, weather.unit)}°
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-white/35">HUM</span>
                      <span className="font-semibold text-white/90">{w.humidity}%</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-white/35">WIND</span>
                      <span className="font-semibold text-white/90">{w.windKmh}</span>
                    </div>
                  </div>
                </div>

                <SegmentedTempBar
                  lowC={w.lowC}
                  highC={w.highC}
                  currentC={w.tempC}
                  unit={weather.unit}
                />
              </>
            ) : (
              <div className="flex h-[96px] items-center justify-between font-mono text-[12px]">
                <span className="text-white/60">
                  {weather.loading ? 'SYNCING OPEN-METEO...' : weather.error || 'NO TELEMETRY'}
                </span>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    weather.refresh();
                  }}
                  className="rounded-[2px] border border-[#00a3ff] px-2.5 py-1 text-[#00a3ff]">
                  RETRY
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Braun Matrix Calendar */}
        <MonthCalendar
          year={clock.year}
          month={clock.month}
          today={clock.day}
          monthOffset={monthOffset}
          focused={focus === 'calendar'}
          onFocus={() => onSetFocus('calendar')}
          onResetMonth={onResetMonth}
        />
      </div>

      {/* Bottom Oscilloscope Hourly Temperature Scrubber */}
      <div
        className={`relative z-10 flex h-[92px] shrink-0 items-center gap-2 rounded-[4px] border bg-[#101214] px-2.5 py-1 transition-colors duration-100 ${
          focus === 'weather' ? 'border-[#00a3ff]' : 'border-[#23272c]'
        }`}>
        {w && w.hourly.length > 0 ? (
          <div className="h-full min-w-0 flex-1">
            <HourlyChart
              points={w.hourly.slice(0, 8)}
              unit={weather.unit}
              variant="compact"
              cursorIndex={hourCursor}
              active={focus === 'weather'}
              onSelectIndex={idx => {
                onSetFocus('weather');
                onSetHourCursor(idx);
              }}
            />
          </div>
        ) : (
          <div className="flex-1 px-2 font-mono text-[12px] text-white/40">
            01 CLOCK · 02 WEATHER SCRUB · 03 CALENDAR · 04 APPS · ESC APPS
          </div>
        )}

        <button
          type="button"
          onClick={onOpenStack}
          className="flex h-[74px] w-[62px] shrink-0 flex-col items-center justify-center gap-1 rounded-[3px] border border-[#23272c] bg-[#08090a] font-mono text-[11px] font-semibold text-white/75 transition-colors active:border-[#00a3ff] active:text-white">
          <span className="text-[#00a3ff]">5D</span>
          <span className="text-[10px] text-white/50">预报 ►</span>
        </button>
      </div>
    </div>
  );
}
