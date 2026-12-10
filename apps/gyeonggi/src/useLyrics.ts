import type { BridgethingClient, LyricLine } from '@bridgething/client';
import { useEffect, useState } from 'react';
import { MOCK } from './mock';
import type { NowPlayingTrack } from './usePlayer';

export type LyricsData = {
  synced: LyricLine[] | null;
  plain: string[] | null;
  source: string;
  instrumental?: boolean;
};

export type LyricsState = {
  data: LyricsData | null;
  loading: boolean;
};

const MAX_LYRICS_CACHE = 30;
const cache = new Map<string, LyricsData | null>();

function putCache(key: string, value: LyricsData | null) {
  if (cache.size >= MAX_LYRICS_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, value);
}

// Parse standard LRC timestamps like [01:23.45] or [01:23.456] (supports multi-tag lines)
function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const tagRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const raw of lrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(raw)) !== null) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const ms = Number(fracRaw.padEnd(3, '0').slice(0, 3));
      timestamps.push(min * 60_000 + sec * 1000 + ms);
    }
    if (timestamps.length === 0) continue;
    const text = raw.replace(tagRe, '').trim();
    if (!text) continue;
    for (const startMs of timestamps) {
      lines.push({ startMs, text });
    }
  }

  lines.sort((a, b) => a.startMs - b.startMs);
  return lines;
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\s*[\(\[]([^)\]]*(remaster|live|feat|ft\.|version|edit|mix|deluxe|radio|explicit|mono|stereo)[^)\]]*)[\)\]]/gi, '')
    .replace(/\s*-\s*(remastered|live|single|radio edit|deluxe).*$/i, '')
    .trim();
}

async function fetchJson(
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
            headers: [
              { name: 'Accept', value: 'application/json' },
              { name: 'User-Agent', value: 'WatchThing/0.1 (BridgeThing Car Thing)' },
            ],
            timeoutMs: 10000,
            redirect: 'follow',
          },
        },
        { timeoutMs: 12000 },
      );
      if (res.ok) {
        const status = res.response.response.status;
        if (status < 200 || status >= 300) return null;
        const bytes = Uint8Array.from(res.response.response.body as unknown as number[]);
        return JSON.parse(new TextDecoder().decode(bytes));
      }
    } catch {
      // fall through to direct fetch
    }
  }

  try {
    const resp = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!resp.ok) return null;
    return resp.json();
  } catch {
    return null;
  }
}

type LrcLibItem = {
  trackName?: string;
  artistName?: string;
  duration?: number;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
};

function fromLrcLib(item: LrcLibItem): LyricsData | null {
  if (item.instrumental) {
    return { synced: null, plain: null, source: 'LRCLIB', instrumental: true };
  }
  const synced = item.syncedLyrics ? parseLrc(item.syncedLyrics) : null;
  const plain = item.plainLyrics
    ? item.plainLyrics
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean)
    : null;
  if ((!synced || synced.length === 0) && (!plain || plain.length === 0)) {
    return null;
  }
  return {
    synced: synced && synced.length > 0 ? synced : null,
    plain,
    source: 'LRCLIB',
  };
}

function mockLyrics(): LyricsData {
  return {
    source: 'Mock',
    plain: null,
    synced: [
      { startMs: 0, text: 'Waiting in a car' },
      { startMs: 36_000, text: 'Waiting for a ride in the dark' },
      { startMs: 42_000, text: 'The night city grows' },
      { startMs: 48_000, text: 'Look and see her eyes, they glow' },
      { startMs: 55_000, text: 'Waiting in a car' },
      { startMs: 62_000, text: 'Waiting for a ride in the dark' },
      { startMs: 68_000, text: 'Drinking in the lounge' },
      { startMs: 75_000, text: 'Following the neon signs' },
    ],
  };
}

export function useLyrics(
  client: BridgethingClient | null,
  track: NowPlayingTrack | null,
  durationMs: number,
  enabled: boolean,
): LyricsState {
  const title = track?.title ?? '';
  const artist = track?.artist ?? '';
  const album = track?.album ?? '';
  const key = title ? `${title}|${artist}` : '';

  const [state, setState] = useState<LyricsState>(() => {
    if (MOCK && title) return { data: mockLyrics(), loading: false };
    if (key && cache.has(key)) return { data: cache.get(key) ?? null, loading: false };
    return { data: null, loading: false };
  });

  useEffect(() => {
    if (!enabled || !title) {
      setState({ data: null, loading: false });
      return;
    }
    if (MOCK) {
      setState({ data: mockLyrics(), loading: false });
      return;
    }
    if (cache.has(key)) {
      setState({ data: cache.get(key) ?? null, loading: false });
      return;
    }

    let cancelled = false;
    setState({ data: null, loading: true });

    const run = async () => {
      let allowLyricsSurface = false;
      let allowNetFetch = false;

      if (client) {
        try {
          const cap = await client.capabilities.get({ timeoutMs: 2500 });
          if (cap.ok) {
            allowLyricsSurface = cap.response.capabilities.available.lyrics;
            allowNetFetch = cap.response.capabilities.available.netFetch;
          }
        } catch {
          // ignore
        }
      }

      // 1. Try BridgeThing native lyrics surface first
      if (client && allowLyricsSurface) {
        try {
          const res = await client.lyrics.get({ timeoutMs: 6000 });
          if (res.ok && res.response.lyrics) {
            const raw = res.response.lyrics;
            const synced = raw.synced && raw.synced.length > 0 ? raw.synced : null;
            const plain = raw.plain
              ? raw.plain
                  .split(/\r?\n/)
                  .map(s => s.trim())
                  .filter(Boolean)
              : null;
            if (synced || plain) {
              const found: LyricsData = { synced, plain, source: raw.source || 'BridgeThing' };
              putCache(key, found);
              if (!cancelled) setState({ data: found, loading: false });
              return;
            }
          }
        } catch {
          // fall through to LRCLIB
        }
      }

      // 2. Fallback: LRCLIB exact match (free, zero API key, synced LRC)
      const params = new URLSearchParams({ track_name: title });
      if (artist) params.set('artist_name', artist);
      if (album) params.set('album_name', album);
      if (durationMs > 0) params.set('duration', String(Math.round(durationMs / 1000)));

      const exact = (await fetchJson(
        client,
        `https://lrclib.net/api/get?${params.toString()}`,
        allowNetFetch,
      )) as LrcLibItem | null;

      if (exact) {
        const parsed = fromLrcLib(exact);
        if (parsed) {
          putCache(key, parsed);
          if (!cancelled) setState({ data: parsed, loading: false });
          return;
        }
      }

      // 3. Fallback: LRCLIB fuzzy search with cleaned title
      const cleaned = cleanTitle(title) || title;
      const searchParams = new URLSearchParams({ track_name: cleaned });
      if (artist) searchParams.set('artist_name', artist);

      const results = (await fetchJson(
        client,
        `https://lrclib.net/api/search?${searchParams.toString()}`,
        allowNetFetch,
      )) as LrcLibItem[] | null;

      let best: LyricsData | null = null;
      if (Array.isArray(results) && results.length > 0) {
        const targetSec = durationMs > 0 ? durationMs / 1000 : null;
        const sorted = [...results].sort((a, b) => {
          const aSynced = a.syncedLyrics ? 1 : 0;
          const bSynced = b.syncedLyrics ? 1 : 0;
          if (aSynced !== bSynced) return bSynced - aSynced;
          if (targetSec != null && a.duration != null && b.duration != null) {
            return Math.abs(a.duration - targetSec) - Math.abs(b.duration - targetSec);
          }
          return 0;
        });
        for (const item of sorted) {
          const parsed = fromLrcLib(item);
          if (parsed) {
            best = parsed;
            break;
          }
        }
      }

      putCache(key, best);
      if (!cancelled) setState({ data: best, loading: false });
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [client, key, title, artist, album, durationMs, enabled]);

  return state;
}
