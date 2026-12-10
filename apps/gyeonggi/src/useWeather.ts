import type { BridgethingClient } from '@bridgething/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MOCK } from './mock';

export type TempUnit = 'C' | 'F';

export type HourlyPoint = {
  time: string; // e.g. "17时" or "现在"
  tempC: number;
  code: number;
  isDay: boolean;
  rainProb: number;
};

export type DailyPoint = {
  dayLabel: string; // e.g. "今天", "周三"
  code: number;
  minC: number;
  maxC: number;
  rainProb: number;
};

export type WeatherData = {
  location: string;
  tempC: number;
  feelsLikeC: number;
  highC: number;
  lowC: number;
  humidity: number;
  windKmh: number;
  rainProb: number;
  code: number;
  isDay: boolean;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  updatedAt: number;
};

export type WeatherState = {
  data: WeatherData | null;
  loading: boolean;
  error: string | null;
  unit: TempUnit;
  toggleUnit: () => void;
  refresh: () => void;
};

const CACHE_KEY = 'watchthing_weather_v1';
const UNIT_KEY = 'watchthing_unit_v1';
const REFRESH_MS = 15 * 60 * 1000;

// Instant fallback coordinates for common IANA timezones if GPS and geocoding are unavailable
const TZ_COORDS: Record<string, { name: string; lat: number; lon: number }> = {
  'America/Toronto': { name: '多伦多', lat: 43.6532, lon: -79.3832 },
  'America/New_York': { name: '纽约', lat: 40.7128, lon: -74.006 },
  'America/Los_Angeles': { name: '洛杉矶', lat: 34.0522, lon: -118.2437 },
  'America/Vancouver': { name: '温哥华', lat: 49.2827, lon: -123.1207 },
  'America/Chicago': { name: '芝加哥', lat: 41.8781, lon: -87.6298 },
  'America/Denver': { name: '丹佛', lat: 39.7392, lon: -104.9903 },
  'Asia/Shanghai': { name: '上海', lat: 31.2304, lon: 121.4737 },
  'Asia/Hong_Kong': { name: '香港', lat: 22.3193, lon: 114.1694 },
  'Asia/Taipei': { name: '台北', lat: 25.033, lon: 121.5654 },
  'Asia/Tokyo': { name: '东京', lat: 35.6762, lon: 139.6503 },
  'Asia/Seoul': { name: '首尔', lat: 37.5665, lon: 126.978 },
  'Asia/Singapore': { name: '新加坡', lat: 1.3521, lon: 103.8198 },
  'Europe/London': { name: '伦敦', lat: 51.5072, lon: -0.1276 },
  'Europe/Paris': { name: '巴黎', lat: 48.8566, lon: 2.3522 },
  'Australia/Sydney': { name: '悉尼', lat: -33.8688, lon: 151.2093 },
};

export type WeatherConditionMeta = {
  label: string;
  kind: 'sun' | 'moon' | 'partly' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
  accent: string;
  glow: string;
};

export function describeWmoCode(code: number, isDay: boolean): WeatherConditionMeta {
  if (code === 0) {
    return isDay
      ? { label: '晴朗', kind: 'sun', accent: '#fbbf24', glow: 'rgba(251, 191, 36, 0.16)' }
      : { label: '晴夜', kind: 'moon', accent: '#93c5fd', glow: 'rgba(99, 102, 241, 0.18)' };
  }
  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? '大部晴朗' : '多云',
      kind: 'partly',
      accent: isDay ? '#fcd34d' : '#a5b4fc',
      glow: isDay ? 'rgba(56, 189, 248, 0.14)' : 'rgba(99, 102, 241, 0.15)',
    };
  }
  if (code === 3) {
    return { label: '阴天', kind: 'cloud', accent: '#94a3b8', glow: 'rgba(148, 163, 184, 0.13)' };
  }
  if (code === 45 || code === 48) {
    return { label: '有雾', kind: 'fog', accent: '#cbd5e1', glow: 'rgba(148, 163, 184, 0.14)' };
  }
  if (code >= 51 && code <= 57) {
    return { label: '毛毛雨', kind: 'drizzle', accent: '#60a5fa', glow: 'rgba(59, 130, 246, 0.16)' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const label = code === 61 || code === 80 ? '小雨' : code === 63 || code === 81 ? '中雨' : '大雨';
    return { label, kind: 'rain', accent: '#38bdf8', glow: 'rgba(14, 165, 233, 0.18)' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: '降雪', kind: 'snow', accent: '#bae6fd', glow: 'rgba(186, 230, 253, 0.16)' };
  }
  if (code >= 95) {
    return { label: '雷阵雨', kind: 'storm', accent: '#a78bfa', glow: 'rgba(139, 92, 246, 0.2)' };
  }
  return { label: '多云', kind: 'cloud', accent: '#94a3b8', glow: 'rgba(148, 163, 184, 0.12)' };
}

export function formatTemp(tempC: number, unit: TempUnit): number {
  return unit === 'F' ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
}

function readCache(): WeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    if (typeof parsed?.tempC !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(data: WeatherData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function mockWeather(): WeatherData {
  return {
    location: '多伦多',
    tempC: 4,
    feelsLikeC: 1,
    highC: 7,
    lowC: -1,
    humidity: 62,
    windKmh: 14,
    rainProb: 20,
    code: 2,
    isDay: true,
    hourly: [
      { time: '现在', tempC: 4, code: 2, isDay: true, rainProb: 15 },
      { time: '17时', tempC: 3, code: 2, isDay: true, rainProb: 20 },
      { time: '18时', tempC: 2, code: 3, isDay: false, rainProb: 25 },
      { time: '19时', tempC: 1, code: 61, isDay: false, rainProb: 45 },
      { time: '20时', tempC: 1, code: 61, isDay: false, rainProb: 40 },
      { time: '21时', tempC: 0, code: 3, isDay: false, rainProb: 20 },
      { time: '22时', tempC: -1, code: 1, isDay: false, rainProb: 10 },
      { time: '23时', tempC: -1, code: 0, isDay: false, rainProb: 5 },
    ],
    daily: [
      { dayLabel: '今天', code: 2, minC: -1, maxC: 7, rainProb: 20 },
      { dayLabel: '周三', code: 0, minC: -2, maxC: 6, rainProb: 5 },
      { dayLabel: '周四', code: 61, minC: 0, maxC: 8, rainProb: 65 },
      { dayLabel: '周五', code: 71, minC: -4, maxC: 2, rainProb: 50 },
      { dayLabel: '周六', code: 1, minC: -3, maxC: 5, rainProb: 10 },
    ],
    updatedAt: Date.now(),
  };
}

const DEFAULT_LOCATION = {
  name: '多伦多',
  lat: 43.6532,
  lon: -79.3832,
};

async function httpGetJson(
  client: BridgethingClient | null,
  url: string,
  allowNetFetch: boolean,
): Promise<unknown> {
  if (client && allowNetFetch) {
    try {
      const res = await client.net.fetch(
        {
          request: {
            url,
            method: 'GET',
            headers: [{ name: 'Accept', value: 'application/json' }],
            timeoutMs: 12000,
            redirect: 'follow',
          },
        },
        { timeoutMs: 15000 },
      );
      if (res.ok) {
        const status = res.response.response.status;
        if (status < 200 || status >= 300) {
          throw new Error(`HTTP ${status}`);
        }
        const bytes = Uint8Array.from(res.response.response.body as unknown as number[]);
        const text = new TextDecoder().decode(bytes);
        return JSON.parse(text);
      }
      // Fall through to direct fetch when no companion gateway is attached
    } catch {
      // Fall through to direct fetch
    }
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}

function dayLabelFromIso(isoDate: string, idx: number): string {
  if (idx === 0) return '今天';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('zh-CN', { weekday: 'short', timeZone: 'UTC' }).format(date);
}

export function useWeather(client: BridgethingClient | null, tzIana: string | null): WeatherState {
  const [data, setData] = useState<WeatherData | null>(() => (MOCK ? mockWeather() : readCache()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<TempUnit>(() => {
    try {
      return localStorage.getItem(UNIT_KEY) === 'F' ? 'F' : 'C';
    } catch {
      return 'C';
    }
  });
  const configCityRef = useRef<string>('');
  const inFlight = useRef(false);

  const toggleUnit = useCallback(() => {
    setUnit(prev => {
      const next: TempUnit = prev === 'C' ? 'F' : 'C';
      try {
        localStorage.setItem(UNIT_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    if (MOCK) {
      setData(mockWeather());
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);

    try {
      let allowGeo = false;
      let allowNetFetch = false;
      if (client) {
        try {
          const cap = await client.capabilities.get({ timeoutMs: 3000 });
          if (cap.ok) {
            allowGeo = cap.response.capabilities.available.geo;
            allowNetFetch = cap.response.capabilities.available.netFetch;
          }
        } catch {
          // ignore capability probe failure
        }
      }

      let lat: number | null = null;
      let lon: number | null = null;
      let location = '';

      // 1. Check optional manual city config from BridgeThing companion
      const cityOverride = configCityRef.current.trim();
      if (cityOverride) {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityOverride)}&count=1&language=zh&format=json`;
        const geo = (await httpGetJson(client, geoUrl, allowNetFetch)) as {
          results?: Array<{ name: string; latitude: number; longitude: number }>;
        };
        const hit = geo.results?.[0];
        if (hit) {
          lat = hit.latitude;
          lon = hit.longitude;
          location = hit.name;
        }
      }

      // 2. Try phone GPS only when a companion actually provides geo
      if (lat == null && client && allowGeo) {
        try {
          const posRes = await client.geo.getOnce({ accuracy: 'coarse', maxAgeS: 600 }, { timeoutMs: 6000 });
          if (posRes.ok) {
            lat = posRes.response.position.lat;
            lon = posRes.response.position.lon;
            try {
              const revUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&localityLanguage=zh`;
              const rev = (await httpGetJson(client, revUrl, allowNetFetch)) as {
                city?: string;
                locality?: string;
                principalSubdivision?: string;
              };
              location = rev.city || rev.locality || rev.principalSubdivision || '当前位置';
            } catch {
              location = '当前位置';
            }
          }
        } catch {
          // fall through to default Toronto
        }
      }

      // 3. Fallback to phone timezone if provided, otherwise default directly to Toronto
      if (lat == null && tzIana) {
        const known = TZ_COORDS[tzIana];
        if (known) {
          lat = known.lat;
          lon = known.lon;
          location = known.name;
        }
      }

      if (lat == null || lon == null) {
        lat = DEFAULT_LOCATION.lat;
        lon = DEFAULT_LOCATION.lon;
        location = DEFAULT_LOCATION.name;
      }

      const forecastUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m` +
        `&hourly=temperature_2m,precipitation_probability,weather_code,is_day` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
        `&forecast_days=5&timezone=auto`;

      const json = (await httpGetJson(client, forecastUrl, allowNetFetch)) as {
        current: {
          time: string;
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          is_day: number;
          weather_code: number;
          wind_speed_10m: number;
        };
        hourly: {
          time: string[];
          temperature_2m: number[];
          precipitation_probability: number[];
          weather_code: number[];
          is_day: number[];
        };
        daily: {
          time: string[];
          weather_code: number[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          precipitation_probability_max: number[];
        };
      };

      const curHourPrefix = json.current.time.slice(0, 13);
      let startIdx = json.hourly.time.findIndex(t => t.slice(0, 13) >= curHourPrefix);
      if (startIdx < 0) startIdx = 0;

      const hourly: HourlyPoint[] = [];
      for (let i = 0; i < 8 && startIdx + i < json.hourly.time.length; i++) {
        const idx = startIdx + i;
        const hh = json.hourly.time[idx].slice(11, 13);
        hourly.push({
          time: i === 0 ? '现在' : `${Number(hh)}时`,
          tempC: json.hourly.temperature_2m[idx],
          code: json.hourly.weather_code[idx],
          isDay: json.hourly.is_day[idx] === 1,
          rainProb: json.hourly.precipitation_probability[idx] ?? 0,
        });
      }

      const daily: DailyPoint[] = json.daily.time.slice(0, 5).map((iso, i) => ({
        dayLabel: dayLabelFromIso(iso, i),
        code: json.daily.weather_code[i],
        minC: json.daily.temperature_2m_min[i],
        maxC: json.daily.temperature_2m_max[i],
        rainProb: json.daily.precipitation_probability_max[i] ?? 0,
      }));

      const nextData: WeatherData = {
        location: location || '当前位置',
        tempC: json.current.temperature_2m,
        feelsLikeC: json.current.apparent_temperature,
        highC: daily[0]?.maxC ?? json.current.temperature_2m,
        lowC: daily[0]?.minC ?? json.current.temperature_2m,
        humidity: json.current.relative_humidity_2m,
        windKmh: Math.round(json.current.wind_speed_10m),
        rainProb: hourly[0]?.rainProb ?? daily[0]?.rainProb ?? 0,
        code: json.current.weather_code,
        isDay: json.current.is_day === 1,
        hourly,
        daily,
        updatedAt: Date.now(),
      };

      setData(nextData);
      writeCache(nextData);
    } catch {
      setError('无网络连接（需开启 Mac USB 网络共享或连接手机/桌面端）');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [client, tzIana]);

  // Read optional BridgeThing config (`city`, `unit`) and listen for changes
  useEffect(() => {
    if (!client) return;
    const applyEntries = (entries: Array<{ key: string; value: string | null }>) => {
      let shouldReload = false;
      for (const e of entries) {
        if (e.key === 'city') {
          const nextCity = e.value ?? '';
          if (nextCity !== configCityRef.current) {
            configCityRef.current = nextCity;
            shouldReload = true;
          }
        } else if (e.key === 'unit' && (e.value === 'C' || e.value === 'F')) {
          setUnit(e.value);
        }
      }
      if (shouldReload) void load();
    };
    const offChanged = client.config.onChanged(c => applyEntries([c]));
    void client.config.list().then(res => {
      if (res.ok) applyEntries(res.response.entries);
    });
    return () => offChanged();
  }, [client, load]);

  // Initial fetch, reconnect fetch, and periodic 15-min refresh
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    if (!client) return () => clearInterval(timer);
    const offConn = client.on(e => {
      if (e.type === 'open') void load();
    });
    return () => {
      clearInterval(timer);
      offConn();
    };
  }, [client, load]);

  return {
    data,
    loading,
    error,
    unit,
    toggleUnit,
    refresh: () => void load(),
  };
}
