import { useMemo } from 'react';

type Props = {
  year: number;
  month: number; // 1..12
  today: number; // 1..31
  /** Relative month offset controlled by rotary dial when Calendar key (3) is focused */
  monthOffset?: number;
  /** Highlight border when Calendar module is focused */
  focused?: boolean;
  onFocus?: () => void;
  onResetMonth?: () => void;
};

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

type Cell = {
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
};

export function MonthCalendar({
  year,
  month,
  today,
  monthOffset = 0,
  focused = false,
  onFocus,
  onResetMonth,
}: Props) {
  const { displayYear, displayMonth, cells, rows } = useMemo(() => {
    const shifted = new Date(Date.UTC(year, month - 1 + monthOffset, 1));
    const y = shifted.getUTCFullYear();
    const m = shifted.getUTCMonth() + 1;

    const firstWeekday = shifted.getUTCDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();

    const totalSlots = firstWeekday + daysInMonth > 35 ? 42 : 35;
    const list: Cell[] = [];
    const isCurrentMonth = y === year && m === month;

    for (let i = 0; i < totalSlots; i++) {
      const col = i % 7;
      const isWeekend = col === 0 || col === 6;
      const offset = i - firstWeekday + 1;

      if (offset < 1) {
        list.push({
          day: prevMonthDays + offset,
          inMonth: false,
          isToday: false,
          isWeekend,
        });
      } else if (offset > daysInMonth) {
        list.push({
          day: offset - daysInMonth,
          inMonth: false,
          isToday: false,
          isWeekend,
        });
      } else {
        list.push({
          day: offset,
          inMonth: true,
          isToday: isCurrentMonth && offset === today,
          isWeekend,
        });
      }
    }

    return { displayYear: y, displayMonth: m, cells: list, rows: totalSlots / 7 };
  }, [year, month, today, monthOffset]);

  return (
    <div
      onClick={onFocus}
      className={`relative flex h-full cursor-pointer flex-col rounded-[4px] border bg-[#101214] px-3.5 py-3 transition-colors duration-100 ${
        focused ? 'border-[#ffb800]' : 'border-[#23272c]'
      }`}>
      {/* Braun / TE instrument header */}
      <div className="flex items-center justify-between border-b border-[#23272c] pb-2">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[18px] font-bold tracking-tight text-white tabular-nums">
            {displayYear}.{String(displayMonth).padStart(2, '0')}
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#ffb800]">
            {monthOffset === 0 ? 'CAL' : monthOffset > 0 ? `+${monthOffset}M` : `${monthOffset}M`}
          </span>
        </div>

        {monthOffset !== 0 ? (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onResetMonth?.();
            }}
            className="rounded-[2px] bg-[#ff5500] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-black">
            TODAY
          </button>
        ) : (
          <span className="font-mono text-[11px] text-white/35">
            {focused ? '◄ 滚轮翻月 ►' : `D${String(today).padStart(2, '0')}`}
          </span>
        )}
      </div>

      {/* Monospace weekday header */}
      <div className="mt-2 grid grid-cols-7 text-center font-mono text-[11px] font-semibold">
        {WEEKDAYS.map((w, idx) => (
          <div
            key={w}
            className={idx === 0 || idx === 6 ? 'text-[#ff5500]/75' : 'text-white/45'}>
            {w}
          </div>
        ))}
      </div>

      {/* Crisp engineering day matrix */}
      <div
        className="mt-1.5 grid flex-1 grid-cols-7 items-center text-center"
        style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {cells.map((cell, idx) => (
          <div key={idx} className="flex items-center justify-center">
            <span
              className={`grid h-[28px] w-[30px] place-items-center rounded-[3px] font-mono text-[13px] tabular-nums transition-colors duration-100 ${
                cell.isToday
                  ? 'bg-[#ff5500] font-bold text-black'
                  : cell.inMonth
                    ? cell.isWeekend
                      ? 'font-medium text-white/45'
                      : 'font-medium text-white/90'
                    : 'font-normal text-white/14'
              }`}>
              {String(cell.day).padStart(2, '0')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
