import type { ConnectionState } from '@bridgething/client';
import {
  IconChevronLeft,
  IconChevronRight,
  IconLayoutGrid,
  IconList,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Empty } from './Empty';
import type { AppEntry } from './mock';
import type { ClockState } from './useClock';

export type AppleAppViewMode = 'honeycomb' | 'list';

type Props = {
  apps: AppEntry[];
  loaded: boolean;
  conn: ConnectionState;
  selected: number;
  launching: string | null;
  viewMode: AppleAppViewMode;
  clock: ClockState;
  onSelectIndex: (index: number) => void;
  onLaunch: (index: number) => void;
  onToggleViewMode: () => void;
  onBack: () => void;
};

const ICON_SIZE = 104;
const X_STEP = 136;
const Y_STEP = 118;
const LIST_ROW_H = 86;
const LIST_GAP = 12;

type HexSlot = {
  app: AppEntry;
  index: number;
  row: number;
  x: number;
  y: number;
};

function computeHoneycomb(apps: AppEntry[]): { slots: HexSlot[]; totalRows: number; contentHeight: number } {
  const slots: HexSlot[] = [];
  let cursor = 0;
  let row = 0;

  while (cursor < apps.length) {
    const cap = row % 2 === 0 ? 5 : 4;
    const count = Math.min(cap, apps.length - cursor);
    const y = row * Y_STEP;
    for (let col = 0; col < count; col++) {
      const x = (col - (count - 1) / 2) * X_STEP;
      slots.push({ app: apps[cursor], index: cursor, row, x, y });
      cursor++;
    }
    row++;
  }

  const totalRows = Math.max(1, row);
  return { slots, totalRows, contentHeight: (totalRows - 1) * Y_STEP };
}

function CircularAppIcon({
  app,
  size,
  selected,
  launching,
}: {
  app: AppEntry;
  size: number;
  selected: boolean;
  launching: boolean;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-full transition-shadow duration-200"
      style={{
        width: size,
        height: size,
        background: app.cover?.plate ?? '#1c2229',
        boxShadow: selected
          ? '0 0 0 3px #ffffff, 0 0 26px rgba(56, 189, 248, 0.35)'
          : '0 6px 18px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
        transform: launching ? 'scale(1.08)' : undefined,
      }}>
      {app.cover ? (
        <img
          src={app.cover.url}
          alt={app.name}
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="grid h-full w-full place-items-center font-display text-[30px] font-semibold text-white/75">
          {app.name.slice(0, 1).toUpperCase()}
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
  const { slots, contentHeight } = useMemo(() => computeHoneycomb(apps), [apps]);
  const [scrollY, setScrollY] = useState(0);
  const listViewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; startY: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  const selectedSlot = slots[selected];
  const currentApp = apps[selected] ?? null;

  useEffect(() => {
    if (viewMode !== 'honeycomb' || !selectedSlot) return;
    const maxY = Math.max(0, contentHeight);
    setScrollY(Math.min(maxY, Math.max(0, selectedSlot.y)));
  }, [viewMode, selectedSlot, contentHeight]);

  useEffect(() => {
    if (viewMode !== 'list') return;
    const el = listViewportRef.current;
    if (!el) return;
    const itemCenter = selected * (LIST_ROW_H + LIST_GAP) + LIST_ROW_H / 2;
    el.scrollTo({ top: Math.max(0, itemCenter - el.clientHeight / 2), behavior: 'smooth' });
  }, [viewMode, selected, apps.length]);

  const onHexPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'honeycomb') return;
    dragRef.current = { id: e.pointerId, startY: e.clientY, startScroll: scrollY, moved: false };
  };

  const onHexPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dy) < 8) return;
    d.moved = true;
    const maxY = Math.max(0, contentHeight);
    setScrollY(Math.min(maxY + 40, Math.max(-40, d.startScroll - dy)));
  };

  const onHexPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    if (d.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
      const maxY = Math.max(0, contentHeight);
      setScrollY(s => Math.min(maxY, Math.max(0, s)));
    }
  };

  const scrollPct =
    apps.length <= 1 ? 0 : Math.min(1, Math.max(0, selected / Math.max(1, apps.length - 1)));

  return (
    <div className="watch-apps-enter relative flex h-full w-full flex-col overflow-hidden bg-black px-6 pb-4 pt-4 select-none">
      {/* Reactive radial-gradient glow matching currently focused app icon (zero blur pass) */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[480px] w-[580px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 transition-[background] duration-500"
        style={{
          background: `radial-gradient(circle, ${currentApp?.cover?.plate ?? '#1d4ed8'} 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-20 flex h-11 shrink-0 items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 rounded-full bg-white/[0.11] py-2 pl-3 pr-4 text-[17px] font-semibold text-white transition-transform active:scale-95">
          <IconChevronLeft size={19} stroke={2.4} />
          <span>表盘</span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          {currentApp ? (
            <div
              key={currentApp.id}
              className="player-rise truncate font-display text-[26px] font-bold tracking-tight text-white">
              {currentApp.name}
            </div>
          ) : (
            <div className="text-[20px] font-semibold text-white/65">App 列表</div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleViewMode}
            className="flex items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.1] px-3.5 py-2 text-[15px] font-semibold text-white transition-transform active:scale-95">
            {viewMode === 'honeycomb' ? (
              <>
                <IconList size={17} />
                <span>列表</span>
              </>
            ) : (
              <>
                <IconLayoutGrid size={17} />
                <span>蜂窝</span>
              </>
            )}
          </button>
          <span className="font-display text-[22px] font-bold tabular-nums text-white">
            {clock.time}
          </span>
        </div>
      </div>

      {apps.length === 0 && loaded && (
        <div className="relative flex-1">
          <Empty title="暂无已安装 App" detail="请通过手机端 BridgeThing 安装应用" />
        </div>
      )}
      {apps.length === 0 && !loaded && conn !== 'open' && (
        <div className="grid flex-1 place-items-center text-[16px] text-white/45">
          正在连接 BridgeThing 守护进程...
        </div>
      )}

      {apps.length > 0 && (
        <div className="relative mt-2 flex min-h-0 flex-1 items-stretch gap-3">
          {viewMode === 'honeycomb' ? (
            <div
              onPointerDown={onHexPointerDown}
              onPointerMove={onHexPointerMove}
              onPointerUp={onHexPointerUp}
              onPointerCancel={onHexPointerUp}
              className="relative min-h-0 flex-1 overflow-hidden"
              style={{ touchAction: 'none' }}>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-10 bg-gradient-to-b from-black to-transparent"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-gradient-to-t from-black to-transparent"
              />

              <div className="absolute left-1/2 top-1/2">
                {slots.map(slot => {
                  const dy = slot.y - scrollY;
                  const dist = Math.abs(dy);
                  const isSel = slot.index === selected;
                  const edgeFactor = Math.max(0.68, 1 - Math.max(0, dist - 70) / 360);
                  const scale = isSel ? edgeFactor * 1.14 : edgeFactor;
                  const opacity = Math.max(0.22, 1 - Math.max(0, dist - 125) / 140);

                  return (
                    <button
                      key={slot.app.id}
                      type="button"
                      onClick={() => {
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        onSelectIndex(slot.index);
                        onLaunch(slot.index);
                      }}
                      className="absolute flex flex-col items-center justify-center focus:outline-none"
                      style={{
                        left: -ICON_SIZE / 2,
                        top: -ICON_SIZE / 2,
                        width: ICON_SIZE,
                        height: ICON_SIZE,
                        opacity,
                        zIndex: isSel ? 15 : 5,
                        transform: `translate3d(${slot.x}px, ${dy}px, 0) scale(${scale.toFixed(3)})`,
                        transition: dragRef.current?.moved
                          ? 'opacity 120ms linear'
                          : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
                      }}>
                      <CircularAppIcon
                        app={slot.app}
                        size={ICON_SIZE}
                        selected={isSel}
                        launching={launching === slot.app.id}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              ref={listViewportRef}
              className="relative min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex flex-col py-6" style={{ gap: LIST_GAP }}>
                {apps.map((app, i) => {
                  const isSel = i === selected;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        onSelectIndex(i);
                        onLaunch(i);
                      }}
                      className={`flex w-full items-center gap-4 rounded-[36px] border px-4 text-left transition-all duration-180 ${
                        isSel
                          ? 'border-white/25 bg-white/[0.15] shadow-lg'
                          : 'border-white/[0.06] bg-white/[0.04]'
                      }`}
                      style={{
                        height: LIST_ROW_H,
                        transform:
                          launching === app.id
                            ? 'scale(1.02)'
                            : isSel
                              ? 'scale(1.005)'
                              : 'scale(0.99)',
                      }}>
                      <CircularAppIcon app={app} size={60} selected={false} launching={false} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-[25px] font-bold text-white">
                          {app.name}
                        </div>
                        {app.description && (
                          <div className="truncate text-[16px] text-white/60">
                            {app.description}
                          </div>
                        )}
                      </div>
                      <IconChevronRight
                        size={26}
                        className={isSel ? 'text-white' : 'text-white/25'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex w-2.5 flex-col items-center justify-center py-6">
            <div className="relative h-full w-1.5 rounded-full bg-white/15">
              <div
                className="absolute left-0 w-full rounded-full bg-[#30d158] transition-all duration-200"
                style={{
                  height: `${Math.max(18, Math.min(48, 100 / Math.max(1, apps.length)))}%`,
                  top: `${scrollPct * (100 - Math.max(18, Math.min(48, 100 / Math.max(1, apps.length))))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="relative z-20 mt-1 flex h-8 shrink-0 items-center justify-between text-[15px] font-medium text-white/50">
        <span className="max-w-[430px] truncate">
          {currentApp?.description || `${apps.length} 个应用`}
        </span>
        <span>滚轮选 · 按下开 · M 切视图 · 返回表盘</span>
      </div>
    </div>
  );
}
