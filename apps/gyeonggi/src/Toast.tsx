import type { WatchFaceId } from './faces/types';

export function Toast({
  message,
  variant = 'apple',
}: {
  message: string | null;
  variant?: WatchFaceId;
}) {
  if (!message) return null;

  if (variant === 'te-braun') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="te-popup pointer-events-none fixed left-1/2 top-1/2 z-50 flex items-center gap-3 rounded-[4px] border border-white/80 bg-[#08090a]/95 px-5 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.85)]">
        <span className="h-2.5 w-2.5 shrink-0 bg-[#ff5500]" />
        <span className="font-mono text-[15px] font-semibold uppercase tracking-[0.08em] text-white">
          {message}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="te-popup pointer-events-none fixed left-1/2 top-1/2 z-50 rounded-full border border-white/15 bg-[#121417]/95 px-5 py-2.5 text-[15px] font-medium text-white shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
      {message}
    </div>
  );
}
