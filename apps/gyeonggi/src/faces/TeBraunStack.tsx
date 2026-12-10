import {
  IconApps,
  IconChevronLeft,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconRefresh,
} from '@tabler/icons-react';
import type { AppEntry } from '../mock';
import type { ClockState } from '../useClock';
import type { Player } from '../usePlayer';
import { describeWmoCode, formatTemp, type WeatherState } from '../useWeather';
import { WeatherIcon } from '../WeatherIcon';
import { HourlyChart } from './TeHourlyChart';

export type StackCardId = 'hourly' | 'daily' | 'audio' | 'apps';

type Props = {
  clock: ClockState;
  weather: WeatherState;
  player: Player;
  apps: AppEntry[];
  cards: StackCardId[];
  activeIndex: number;
  hourCursor: number;
  onSelectCard: (index: number) => void;
  onSetHourCursor: (index: number) => void;
  onBackToFace: () => void;
  onOpenApps: () => void;
  onOpenAudio: () => void;
};

const SEG_COUNT = 24;

function DailyLedBar({
  minC,
  maxC,
  weekMin,
  weekSpan,
}: {
  minC: number;
  maxC: number;
  weekMin: number;
  weekSpan: number;
}) {
  const startIdx = Math.floor(((minC - weekMin) / weekSpan) * (SEG_COUNT - 1));
  const endIdx = Math.max(startIdx + 1, Math.ceil(((maxC - weekMin) / weekSpan) * (SEG_COUNT - 1)));

  const colorAt = (i: number) => {
    const t = i / (SEG_COUNT - 1);
    if (t < 0.35) return '#00a3ff';
    if (t < 0.65) return '#00d26a';
    if (t < 0.85) return '#ffb800';
    return '#ff5500';
  };

  return (
    <div className="grid flex-1 grid-cols-24 gap-[2px]">
      {Array.from({ length: SEG_COUNT }, (_, i) => {
        const active = i >= startIdx && i <= endIdx;
        return (
          <span
            key={i}
            className="h-2.5 rounded-[1px]"
            style={{ background: active ? colorAt(i) : '#1d2025' }}
          />
        );
      })}
    </div>
  );
}

export function SmartStack({
  clock,
  weather,
  player,
  apps,
  cards,
  activeIndex,
  hourCursor,
  onSelectCard,
  onSetHourCursor,
  onBackToFace,
  onOpenApps,
  onOpenAudio,
}: Props) {
  const w = weather.data;
  const activeId = cards[activeIndex] ?? 'hourly';
  const weekMin = w ? Math.min(...w.daily.map(d => d.minC)) : 0;
  const weekMax = w ? Math.max(...w.daily.map(d => d.maxC)) : 10;
  const weekSpan = Math.max(1, weekMax - weekMin);

  const labelFor = (id: StackCardId) => {
    switch (id) {
      case 'hourly':
        return '01 逐时示波';
      case 'daily':
        return '02 五日预报';
      case 'audio':
        return '03 播放中';
      case 'apps':
        return '04 全部 APP';
    }
  };

  const accentFor = (id: StackCardId) => {
    switch (id) {
      case 'hourly':
        return '#00a3ff';
      case 'daily':
        return '#ffb800';
      case 'audio':
        return '#00d26a';
      case 'apps':
        return '#ff5500';
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-[#08090a] px-5 pb-4 pt-3 select-none">
      {/* Top TE Instrument Header */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFace}
          className="flex h-7 items-center gap-1 rounded-[3px] border border-[#23272c] bg-[#101214] px-2.5 font-mono text-[12px] font-semibold text-white/85 active:border-white">
          <IconChevronLeft size={14} />
          <span>ESC 表盘</span>
        </button>

        <div className="flex items-center gap-1.5">
          {cards.map((c, idx) => {
            const isAct = idx === activeIndex;
            const accent = accentFor(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => onSelectCard(idx)}
                className="h-7 rounded-[3px] border px-2.5 font-mono text-[11px] font-semibold transition-colors duration-100"
                style={{
                  borderColor: isAct ? accent : '#23272c',
                  background: isAct ? accent : '#101214',
                  color: isAct ? '#08090a' : 'rgba(255,255,255,0.6)',
                }}>
                {labelFor(c)}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[17px] font-bold tabular-nums text-white/90">
          {clock.time}
        </span>
      </div>

      {/* Main Content + Segmented Step Gauge */}
      <div className="relative mt-3 flex min-h-0 min-w-0 flex-1 items-stretch gap-3">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {activeId === 'hourly' && (
            <div className="player-rise flex h-full flex-col justify-between rounded-[4px] border border-[#00a3ff]/60 bg-[#101214] p-4">
              <div className="flex items-center justify-between border-b border-[#23272c] pb-2.5">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[12px] font-bold uppercase tracking-wider text-[#00a3ff]">
                    OSCILLOSCOPE · {w?.location ?? '多伦多'}
                  </span>
                  <span className="font-mono text-[20px] font-bold text-white">
                    {w
                      ? `${formatTemp(w.tempC, weather.unit)}°${weather.unit} ${describeWmoCode(w.code, w.isDay).label}`
                      : 'NO DATA'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={weather.refresh}
                  className="flex items-center gap-1.5 rounded-[3px] border border-[#23272c] bg-[#08090a] px-2.5 py-1 font-mono text-[11px] text-white/80 active:border-[#00a3ff]">
                  <IconRefresh size={13} className={weather.loading ? 'animate-spin' : ''} />
                  <span>SYNC</span>
                </button>
              </div>

              {w && w.hourly.length > 0 ? (
                <div className="min-h-0 flex-1 py-2">
                  <HourlyChart
                    points={w.hourly.slice(0, 8)}
                    unit={weather.unit}
                    variant="full"
                    cursorIndex={hourCursor}
                    active={true}
                    onSelectIndex={onSetHourCursor}
                  />
                </div>
              ) : (
                <div className="grid flex-1 place-items-center font-mono text-white/45">
                  PRESS ENTER TO REFRESH
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#23272c] pt-2 font-mono text-[11px] text-white/45">
                <span>◄ 逆转回表盘 · 顺转看五日预报 ►</span>
                <span>ENTER 刷新 · ESC 返回</span>
              </div>
            </div>
          )}

          {activeId === 'daily' && (
            <div className="player-rise flex h-full flex-col justify-between rounded-[4px] border border-[#ffb800]/60 bg-[#101214] p-4">
              <div className="flex items-center justify-between border-b border-[#23272c] pb-2.5">
                <span className="font-mono text-[14px] font-bold uppercase tracking-wider text-[#ffb800]">
                  5-DAY FORECAST · {w?.location ?? '多伦多'}
                </span>
                <span className="font-mono text-[12px] text-white/45">UNIT °{weather.unit}</span>
              </div>

              {w && w.daily.length > 0 ? (
                <div className="flex flex-1 flex-col justify-center gap-2 py-2">
                  {w.daily.map((d, idx) => (
                    <div
                      key={`${d.dayLabel}-${idx}`}
                      className={`flex items-center gap-4 rounded-[3px] border px-3.5 py-2.5 font-mono ${
                        idx === 0
                          ? 'border-[#ff5500]/50 bg-[#16191d]'
                          : 'border-[#1d2025] bg-[#0b0d0f]'
                      }`}>
                      <span
                        className={`w-12 text-[14px] font-bold ${
                          idx === 0 ? 'text-[#ff5500]' : 'text-white/90'
                        }`}>
                        {d.dayLabel}
                      </span>
                      <WeatherIcon code={d.code} isDay={true} size={22} />
                      <span className="w-11 text-[12px] tabular-nums text-[#00a3ff]">
                        {d.rainProb > 0 ? `${d.rainProb}%` : '--'}
                      </span>
                      <span className="w-9 text-right text-[14px] tabular-nums text-white/50">
                        {formatTemp(d.minC, weather.unit)}°
                      </span>
                      <DailyLedBar
                        minC={d.minC}
                        maxC={d.maxC}
                        weekMin={weekMin}
                        weekSpan={weekSpan}
                      />
                      <span className="w-9 text-[14px] font-bold tabular-nums text-white">
                        {formatTemp(d.maxC, weather.unit)}°
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid flex-1 place-items-center font-mono text-white/45">
                  NO FORECAST DATA
                </div>
              )}
            </div>
          )}

          {activeId === 'audio' && player.track && (
            <div
              onClick={onOpenAudio}
              className="player-rise flex h-full w-full min-w-0 cursor-pointer items-center gap-6 overflow-hidden rounded-[4px] border border-[#00d26a]/60 bg-[#101214] px-7 py-5">
              {player.track.artUrl ? (
                <img
                  src={player.track.artUrl}
                  alt=""
                  draggable={false}
                  className="h-44 w-44 shrink-0 rounded-[4px] border border-[#23272c] object-cover"
                />
              ) : (
                <div className="h-44 w-44 shrink-0 rounded-[4px] border border-[#23272c] bg-[#08090a]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[12px] font-bold uppercase tracking-wider text-[#00d26a]">
                  NOW PLAYING
                </div>
                <div className="mt-1 truncate font-display text-[32px] font-semibold text-white">
                  {player.track.title}
                </div>
                <div className="mt-1 truncate font-mono text-[18px] text-white/60">
                  {player.track.artist}
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      player.toggle();
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-[3px] bg-[#00d26a] text-black">
                    {player.playing ? (
                      <IconPlayerPauseFilled size={22} />
                    ) : (
                      <IconPlayerPlayFilled size={22} />
                    )}
                  </button>
                  <span className="font-mono text-[12px] text-white/45">
                    ENTER 打开完整播放器
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeId === 'apps' && (
            <div
              onClick={onOpenApps}
              className="player-rise flex h-full cursor-pointer flex-col items-center justify-center gap-5 rounded-[4px] border border-[#ff5500]/60 bg-[#101214] p-6 text-center">
              <div className="flex items-center justify-center gap-2.5">
                {apps.slice(0, 5).map((app, i) => (
                  <div
                    key={app.id}
                    className="relative h-16 w-16 overflow-hidden rounded-[4px] border border-[#363c44] bg-[#08090a]">
                    {app.cover ? (
                      <img
                        src={app.cover.url}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center font-mono text-white/60">
                        {String(i + 1).padStart(2, '0')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div>
                <div className="flex items-center justify-center gap-2 font-mono text-[22px] font-bold text-white">
                  <IconApps size={22} className="text-[#ff5500]" />
                  <span>ALL APPS [{String(apps.length).padStart(2, '0')}]</span>
                </div>
                <div className="mt-1 font-mono text-[12px] text-white/50">
                  ENTER 进入 TE 工程矩阵应用列表
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right-edge TE Segmented LED Indicator */}
        <div className="flex w-2.5 flex-col items-center justify-center gap-1.5 py-4">
          {cards.map((c, idx) => (
            <div
              key={c}
              className="w-2 rounded-[1px] transition-all duration-100"
              style={{
                height: idx === activeIndex ? 36 : 12,
                background: idx === activeIndex ? accentFor(c) : '#23272c',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
