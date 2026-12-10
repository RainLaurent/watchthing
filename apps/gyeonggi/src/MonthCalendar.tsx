import { IconApps, IconClock } from '@tabler/icons-react';
import { memo, useMemo } from 'react';

type Props = {
  year: number;
  month: number; // 1..12
  today: number; // 1..31
  onNextFace?: () => void;
  onOpenApps?: () => void;
};

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

type Cell = {
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
};

export const MonthCalendar = memo(function MonthCalendar({
  year,
  month,
  today,
  onNextFace,
  onOpenApps,
}: Props) {
  const { cells, rows } = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();

    const totalSlots = firstWeekday + daysInMonth > 35 ? 42 : 35;
    const list: Cell[] = [];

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
          isToday: offset === today,
          isWeekend,
        });
      }
    }

    return { cells: list, rows: totalSlots / 7 };
  }, [year, month, today]);

  return (
    <div className="flex h-full flex-col rounded-[30px] border border-white/12 bg-[#12151a]/88 px-4 py-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
      {/* Large Apple Calendar header + subtle watch face / apps triggers */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[32px] font-bold leading-none tracking-tight text-[#ff453a]">
            {month}月
          </span>
          <span className="font-display text-[18px] font-semibold tabular-nums text-white/45">
            {year}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onNextFace && (
            <button
              type="button"
              onClick={onNextFace}
              aria-label="切换表盘"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.08] text-white/80 transition-transform active:scale-90">
              <IconClock size={18} stroke={2} />
            </button>
          )}
          {onOpenApps && (
            <button
              type="button"
              onClick={onOpenApps}
              aria-label="打开 App 列表"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-white/[0.10] text-white transition-transform active:scale-90">
              <IconApps size={18} stroke={2} />
            </button>
          )}
        </div>
      </div>

      {/* Bold weekday labels */}
      <div className="mt-3.5 grid grid-cols-7 text-center text-[16px] font-semibold">
        {WEEKDAYS.map((w, idx) => (
          <div
            key={w}
            className={idx === 0 || idx === 6 ? 'text-white/40' : 'text-white/65'}>
            {w}
          </div>
        ))}
      </div>

      {/* Large Apple Watch legibility calendar grid */}
      <div
        className="mt-2 grid flex-1 grid-cols-7 items-center text-center"
        style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {cells.map((cell, idx) => (
          <div key={idx} className="relative flex items-center justify-center">
            {cell.isToday && (
              <span
                aria-hidden
                className="today-glow-ring pointer-events-none absolute h-[38px] w-[38px] rounded-full border-2 border-[#ff453a]"
              />
            )}
            <span
              className={`relative grid h-[38px] w-[38px] place-items-center rounded-full text-[20px] tabular-nums ${
                cell.isToday
                  ? 'today-glow bg-[#ff453a] text-[21px] font-bold text-white'
                  : cell.inMonth
                    ? cell.isWeekend
                      ? 'font-semibold text-white/50'
                      : 'font-semibold text-white/95'
                    : 'font-normal text-white/16'
              }`}>
              {cell.day}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});
