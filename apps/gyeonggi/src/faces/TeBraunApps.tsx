import type { ConnectionState } from '@bridgething/client';
import { IconChevronLeft, IconLayoutGrid, IconList } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { Empty } from '../Empty';
import type { AppEntry } from '../mock';
import type { ClockState } from '../useClock';

export type AppViewMode = 'matrix' | 'list';

type Props = {
  apps: AppEntry[];
  loaded: boolean;
  conn: ConnectionState;
  selected: number;
  launching: string | null;
  viewMode: AppViewMode;
  clock: ClockState;
  onSelectIndex: (index: number) => void;
  onLaunch: (index: number) => void;
  onToggleViewMode: () => void;
  onBack: () => void;
};

const GAUGE_BARS = 18;

function CornerBrackets() {
  return (
    <>
      <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-2.5 w-2.5 border-l-2 border-t-2 border-[#ff5500]" />
      <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-2.5 w-2.5 border-r-2 border-t-2 border-[#ff5500]" />
      <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b-2 border-l-2 border-[#ff5500]" />
      <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-2.5 w-2.5 border-b-2 border-r-2 border-[#ff5500]" />
    </>
  );
}

function SquareAppIcon({ app, size }: { app: AppEntry; size: number }) {
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-[4px] border border-white/15"
      style={{
        width: size,
        height: size,
        background: app.cover?.plate ?? '#171a1e',
      }}>
      {app.cover ? (
        <img
          src={app.cover.url}
          alt={app.name}
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="grid h-full w-full place-items-center font-mono text-[20px] font-bold text-white/70">
          {app.name.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  );
}

export function WatchApps({
  apps,
  loaded,
  conn,
  selected,
  launching,
  viewMode,
  clock,
  onSelectIndex,
  onLaunch,
  onToggleViewMode,
  onBack,
}: Props) {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentApp = apps[selected] ?? null;

  useEffect(() => {
    const el = itemRefs.current[selected];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selected, viewMode, apps.length]);

  const activeGaugeIdx =
    apps.length <= 1
      ? 0
      : Math.round((selected / Math.max(1, apps.length - 1)) * (GAUGE_BARS - 1));

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#08090a] px-5 pb-3.5 pt-3 select-none">
      {/* Top TE Instrument Navigation Bar */}
      <div className="relative z-20 flex h-8 shrink-0 items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-7 items-center gap-1 rounded-[3px] border border-[#23272c] bg-[#101214] px-2.5 font-mono text-[12px] font-semibold text-white/85 active:border-white">
          <IconChevronLeft size={14} />
          <span>ESC 表盘</span>
        </button>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 font-mono">
          <span className="rounded-[2px] bg-[#00d26a] px-1.5 py-0.5 text-[11px] font-bold text-black">
            {String(selected + 1).padStart(2, '0')}/{String(apps.length).padStart(2, '0')}
          </span>
          <span className="truncate text-[16px] font-bold tracking-tight text-white">
            {currentApp?.name ?? 'APPS'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleViewMode}
            className="flex h-7 items-center gap-1.5 rounded-[3px] border border-[#23272c] bg-[#101214] px-2.5 font-mono text-[11px] font-semibold text-white/80 active:border-[#ff5500]">
            {viewMode === 'matrix' ? (
              <>
                <IconList size={13} />
                <span>M · LIST</span>
              </>
            ) : (
              <>
                <IconLayoutGrid size={13} />
                <span>M · MATRIX</span>
              </>
            )}
          </button>
          <span className="font-mono text-[16px] font-bold tabular-nums text-white/85">
            {clock.time}
          </span>
        </div>
      </div>

      {/* Empty / waiting states */}
      {apps.length === 0 && loaded && (
        <div className="relative flex-1">
          <Empty title="NO APPS INSTALLED" detail="Install apps via BridgeThing" />
        </div>
      )}
      {apps.length === 0 && !loaded && conn !== 'open' && (
        <div className="grid flex-1 place-items-center font-mono text-[14px] text-white/45">
          CONNECTING TO DAEMON...
        </div>
      )}

      {/* Main Content Area + Segmented LED Scroll Gauge */}
      {apps.length > 0 && (
        <div className="relative mt-2.5 flex min-h-0 flex-1 items-stretch gap-3">
          {viewMode === 'matrix' ? (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="grid grid-cols-4 gap-2.5 py-1">
                {apps.map((app, i) => {
                  const isSel = i === selected;
                  const isLaunch = launching === app.id;
                  return (
                    <button
                      key={app.id}
                      ref={el => {
                        itemRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => {
                        onSelectIndex(i);
                        onLaunch(i);
                      }}
                      className={`relative flex h-[148px] flex-col items-center justify-between rounded-[4px] border p-2.5 transition-colors duration-100 focus:outline-none ${
                        isSel
                          ? 'border-[#ff5500]/65 bg-[#171a1e]'
                          : 'border-[#23272c] bg-[#101214]'
                      }`}
                      style={{
                        transform: isLaunch ? 'scale(0.97)' : undefined,
                      }}>
                      {isSel && <CornerBrackets />}

                      {/* Index + hardware preset indicator */}
                      <div className="flex w-full items-center justify-between font-mono text-[10px]">
                        <span className={isSel ? 'font-bold text-[#ff5500]' : 'text-white/35'}>
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="h-1.5 w-1.5 rounded-[1px]"
                          style={{
                            background: isSel ? '#ff5500' : i < 4 ? '#00d26a' : '#2a2f36',
                          }}
                        />
                      </div>

                      <SquareAppIcon app={app} size={66} />

                      <div className="w-full truncate text-center font-mono text-[13px] font-semibold text-white">
                        {app.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex flex-col gap-1.5 py-1">
                {apps.map((app, i) => {
                  const isSel = i === selected;
                  const isLaunch = launching === app.id;
                  return (
                    <button
                      key={app.id}
                      ref={el => {
                        itemRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => {
                        onSelectIndex(i);
                        onLaunch(i);
                      }}
                      className={`flex h-[62px] w-full items-center gap-3.5 rounded-[4px] border px-3 text-left transition-colors duration-100 ${
                        isSel
                          ? 'border-[#ff5500] bg-[#ff5500] text-black'
                          : 'border-[#23272c] bg-[#101214] text-white'
                      }`}
                      style={{
                        transform: isLaunch ? 'scale(0.99)' : undefined,
                      }}>
                      <span
                        className={`w-7 font-mono text-[13px] font-bold tabular-nums ${
                          isSel ? 'text-black' : 'text-white/40'
                        }`}>
                        {String(i + 1).padStart(2, '0')}
                      </span>

                      <SquareAppIcon app={app} size={42} />

                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-[18px] font-bold">
                          {app.name}
                        </div>
                        {app.description && (
                          <div
                            className={`truncate font-mono text-[12px] ${
                              isSel ? 'text-black/75' : 'text-white/45'
                            }`}>
                            {app.description}
                          </div>
                        )}
                      </div>

                      <span
                        className={`font-mono text-[12px] font-bold ${
                          isSel ? 'text-black' : 'text-white/25'
                        }`}>
                        {isSel ? 'OPEN ►' : '►'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Right-edge Segmented LED Scroll Gauge */}
          <div className="flex w-2.5 flex-col justify-between py-1">
            {Array.from({ length: GAUGE_BARS }, (_, i) => {
              const isAct = i === activeGaugeIdx;
              const isNear = Math.abs(i - activeGaugeIdx) === 1;
              return (
                <span
                  key={i}
                  className="h-[14px] w-2 rounded-[1px] transition-colors duration-75"
                  style={{
                    background: isAct ? '#ff5500' : isNear ? '#ff550055' : '#1d2025',
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Hardware Key Legend */}
      <div className="relative z-20 mt-2 flex h-6 shrink-0 items-center justify-between border-t border-[#23272c] pt-1 font-mono text-[11px] text-white/45">
        <span className="max-w-[380px] truncate">
          {currentApp?.description || `TOTAL ${apps.length} APPS`}
        </span>
        <span>1-4 快启 · 滚轮选 · ENTER 开 · M 切视图 · ESC 回表盘</span>
      </div>
    </div>
  );
}
