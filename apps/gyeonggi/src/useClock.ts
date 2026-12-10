import type { BridgethingClient, TimeInfo } from '@bridgething/client';
import { useEffect, useMemo, useRef, useState } from 'react';

export type ClockState = {
  /** Compact HH:MM for top bar */
  time: string;
  /** Two-digit hour (24h) */
  hours: string;
  /** Two-digit minute */
  minutes: string;
  /** Two-digit second */
  seconds: string;
  /** Localized date string e.g. "12月8日" */
  dateShort: string;
  /** Localized weekday e.g. "周二" */
  weekday: string;
  /** Calendar parts in active timezone */
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  /** IANA timezone from phone daemon, if available */
  tzIana: string | null;
  /** Locale from phone daemon, if available */
  locale: string | null;
  /** Current wall clock timestamp in ms */
  nowMs: number;
};

const DEFAULT_TZ = 'America/Toronto';

// Formatted from the daemon's wall clock rather than the kiosk's, so the display
// matches the phone's timezone and locale even though Car Thing has no RTC battery.
export function useClock(client: BridgethingClient | null): ClockState {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [meta, setMeta] = useState<{ tzIana: string | null; locale: string | null }>({
    tzIana: null,
    locale: null,
  });
  const skewMs = useRef(0);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now() - skewMs.current), 1000);
    if (!client) {
      return () => clearInterval(tick);
    }

    const apply = (t: TimeInfo) => {
      skewMs.current = t.wallClockUnixS == null ? 0 : Date.now() - t.wallClockUnixS * 1000;
      setNowMs(Date.now() - skewMs.current);
      setMeta(prev =>
        prev.tzIana === t.tzIana && prev.locale === t.locale
          ? prev
          : { tzIana: t.tzIana, locale: t.locale },
      );
    };

    const offSnap = client.time.onSnapshot(r => apply(r.time));
    const offChanged = client.time.onChanged(r => apply(r.time));
    void client.time.get().then(r => {
      if (r.ok) apply(r.response.time);
    });

    return () => {
      offSnap();
      offChanged();
      clearInterval(tick);
    };
  }, [client]);

  return useMemo(() => {
    const tz = meta.tzIana ?? DEFAULT_TZ;
    const date = new Date(nowMs);

    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const pick = (type: string) => timeParts.find(p => p.type === type)?.value ?? '00';
    const rawHours = pick('hour');
    const hours = rawHours === '24' ? '00' : rawHours;
    const minutes = pick('minute');
    const seconds = pick('second');

    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const pickDate = (type: string) => Number(dateParts.find(p => p.type === type)?.value ?? 0);
    const year = pickDate('year');
    const month = pickDate('month');
    const day = pickDate('day');

    const monthDay = new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz,
      month: 'numeric',
      day: 'numeric',
    }).format(date);

    const weekday = new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz,
      weekday: 'short',
    }).format(date);

    return {
      time: `${hours}:${minutes}`,
      hours,
      minutes,
      seconds,
      dateShort: monthDay,
      weekday,
      year,
      month,
      day,
      tzIana: meta.tzIana,
      locale: meta.locale,
      nowMs,
    };
  }, [nowMs, meta.tzIana, meta.locale]);
}
