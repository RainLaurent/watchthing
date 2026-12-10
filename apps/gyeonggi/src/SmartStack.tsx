import {
  IconApps,
  IconChevronUp,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconRefresh,
} from '@tabler/icons-react';
import { HourlyChart } from './HourlyChart';
import type { AppEntry } from './mock';
import type { ClockState } from './useClock';
import type { Player } from './usePlayer';
import { describeWmoCode, formatTemp, type WeatherState } from './useWeather';
import { WeatherBackdrop } from './WeatherBackdrop';
import { WeatherIcon } from './WeatherIcon';

export type StackCardId = 'hourly' | 'daily' | 'audio' | 'apps';

type Props = {
  clock: ClockState;
  weather: WeatherState;
  player: Player;
  apps: AppEntry[];
  cards: StackCardId[];
  activeIndex: number;
  onSelectCard: (index: number) => void;
  onBackToFace: () => void;
  onOpenApps: () => void;
  onOpenAudio: () => void;
};

export function SmartStack({
  clock,
  weather,
  player,
  apps,
  cards,
  activeIndex,
  onSelectCard,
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
        return '逐小时天气';
      case 'daily':
        return '未来 5 天预报';
      case 'audio':
        return '正在播放';
      case 'apps':
        return '全部 App';
    }
  };

  return (
    <div className="watch-stack-enter relative flex h-full w-full flex-col overflow-hidden bg-black px-6 pb-5 pt-4 select-none">
      <WeatherBackdrop code={w?.code ?? 2} isDay={w?.isDay ?? true} />
      <div className="relative z-10 flex h-11 items-center justify-between">
        <button
          type="button"
          onClick={onBackToFace}
          className="flex items-center gap-1.5 rounded-full bg-white/[0.1] px-4 py-2 text-[17px] font-semibold text-white transition-transform active:scale-95">
          <IconChevronUp size={18} />
          <span>表盘</span>
        </button>

        <div className="flex items-center gap-2">
          {cards.map((c, idx) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelectCard(idx)}
              className={`rounded-full px-4 py-1.5 text-[16px] font-semibold transition-all duration-200 ${
                idx === activeIndex ? 'scale-105 bg-white text-black' : 'bg-white/[0.08] text-white/65'
              }`}>
              {labelFor(c)}
            </button>
          ))}
        </div>

        <span className="font-display text-[24px] font-bold tabular-nums text-white">
          {clock.time}
        </span>
      </div>

      <div className="relative z-10 mt-3.5 flex min-h-0 min-w-0 flex-1 items-stretch gap-4">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col justify-center overflow-hidden">
          {activeId === 'hourly' && (
            <div
              key="card-hourly"
              className="player-rise flex h-full flex-col justify-between rounded-[32px] border border-white/14 bg-[#12161c]/90 px-6 py-5 shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-3">
                  <span className="text-[28px] font-bold text-white">
                    {w
                      ? `${formatTemp(w.tempC, weather.unit)}° ${describeWmoCode(w.code, w.isDay).label}`
                      : '暂无数据'}
                  </span>
                  <span className="text-[18px] font-semibold text-[#38bdf8]">
                    {w?.location ?? '多伦多'} · 逐小时曲线
                  </span>
                </div>
                <button
                  type="button"
                  onClick={weather.refresh}
                  className="flex items-center gap-1.5 rounded-full bg-white/12 px-4 py-1.5 text-[15px] font-semibold text-white active:scale-95">
                  <IconRefresh size={16} className={weather.loading ? 'animate-spin' : ''} />
                  <span>刷新</span>
                </button>
              </div>

              {w && w.hourly.length > 0 ? (
                <div className="min-h-0 flex-1 py-2">
                  <HourlyChart points={w.hourly.slice(0, 8)} unit={weather.unit} variant="full" />
                </div>
              ) : (
                <div className="grid flex-1 place-items-center text-[18px] text-white/55">
                  按确认键刷新天气数据
                </div>
              )}
            </div>
          )}

          {activeId === 'daily' && (
            <div
              key="card-daily"
              className="player-rise flex h-full flex-col justify-between rounded-[32px] border border-white/14 bg-[#12161c]/90 px-6 py-4 shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between">
                <div className="text-[24px] font-bold text-white">
                  {w?.location ?? '多伦多'} · 未来 5 天
                </div>
                <span className="text-[16px] font-semibold text-white/55">°{weather.unit}</span>
              </div>

              {w && w.daily.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {w.daily.map((d, idx) => {
                    const leftPct = ((d.minC - weekMin) / weekSpan) * 100;
                    const widthPct = Math.max(10, ((d.maxC - d.minC) / weekSpan) * 100);
                    return (
                      <div
                        key={`${d.dayLabel}-${idx}`}
                        className={`flex items-center gap-4 rounded-2xl px-4 py-2 ${
                          idx === 0 ? 'bg-white/[0.11]' : 'bg-white/[0.05]'
                        }`}>
                        <span className="w-16 text-[21px] font-bold text-white">
                          {d.dayLabel}
                        </span>
                        <WeatherIcon code={d.code} isDay={true} size={30} animated={idx === 0} />
                        <span className="w-14 text-[16px] font-semibold tabular-nums text-[#38bdf8]">
                          {d.rainProb > 0 ? `${d.rainProb}%` : ''}
                        </span>
                        <span className="w-12 text-right text-[21px] font-semibold tabular-nums text-white/60">
                          {formatTemp(d.minC, weather.unit)}°
                        </span>
                        <div className="relative h-2.5 flex-1 rounded-full bg-white/12">
                          <div
                            className="absolute top-0 h-full rounded-full"
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              background:
                                'linear-gradient(90deg, #38bdf8 0%, #34d399 45%, #fbbf24 85%, #fb923c 100%)',
                            }}
                          />
                        </div>
                        <span className="w-12 text-[21px] font-bold tabular-nums text-white">
                          {formatTemp(d.maxC, weather.unit)}°
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid flex-1 place-items-center text-[18px] text-white/55">暂无预报数据</div>
              )}
            </div>
          )}

          {activeId === 'audio' && player.track && (
            <div
              key="card-audio"
              onClick={onOpenAudio}
              className="player-rise flex h-full w-full min-w-0 cursor-pointer items-center gap-7 overflow-hidden rounded-[32px] border border-white/14 bg-[#12161c]/90 px-7 py-6 shadow-[0_20px_48px_rgba(0,0,0,0.5)]">
              {player.track.artUrl ? (
                <img
                  src={player.track.artUrl}
                  alt=""
                  draggable={false}
                  className="h-48 w-48 shrink-0 rounded-[24px] border border-white/12 object-cover shadow-[0_18px_40px_rgba(0,0,0,0.65)]"
                />
              ) : (
                <div className="h-48 w-48 shrink-0 rounded-[24px] bg-white/10" />
              )}
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="text-[16px] font-bold text-[#30d158]">正在播放</div>
                <div className="mt-1 truncate font-display text-[32px] font-bold text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                  {player.track.title}
                </div>
                <div className="mt-1 truncate text-[21px] font-medium text-white/70">
                  {player.track.artist}
                </div>
                <div className="mt-5 flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      player.toggle();
                    }}
                    className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white text-black shadow-[0_10px_24px_rgba(0,0,0,0.5)] active:scale-95">
                    {player.playing ? (
                      <IconPlayerPauseFilled size={26} />
                    ) : (
                      <IconPlayerPlayFilled size={26} className="translate-x-[1px]" />
                    )}
                  </button>
                  <span className="truncate text-[16px] font-medium text-white/60">
                    按确认键打开同步歌词播放器
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeId === 'apps' && (
            <div
              onClick={onOpenApps}
              className="player-rise flex h-full cursor-pointer flex-col items-center justify-center gap-5 rounded-[30px] border border-white/12 bg-white/[0.06] p-8 text-center active:scale-[0.99]">
              <div className="flex items-center justify-center gap-3">
                {apps.slice(0, 5).map(app => (
                  <div
                    key={app.id}
                    className="h-16 w-16 overflow-hidden rounded-full border border-white/15 bg-white/10 shadow-lg">
                    {app.cover ? (
                      <img
                        src={app.cover.url}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-white/50">
                        {app.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div>
                <div className="flex items-center justify-center gap-2 text-[26px] font-semibold text-white">
                  <IconApps size={26} />
                  <span>全部 App</span>
                </div>
                <div className="mt-1 text-[15px] text-white/55">
                  按下滚轮或点击进入 Apple Watch App 列表（共 {apps.length} 个）
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex w-3 flex-col items-center justify-center gap-2 py-4">
          {cards.map((c, idx) => (
            <div
              key={c}
              className="w-1.5 rounded-full transition-all duration-200"
              style={{
                height: idx === activeIndex ? 32 : 10,
                background: idx === activeIndex ? '#30d158' : 'rgba(255,255,255,0.22)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
