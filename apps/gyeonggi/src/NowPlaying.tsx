import {
  IconBlockquote,
  IconChevronDown,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlayerSkipBackFilled,
  IconPlayerSkipForwardFilled,
} from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { CrossFade } from './CrossFade';
import { Marquee } from './Marquee';
import { Plate } from './Plate';
import type { LyricsState } from './useLyrics';
import type { Player } from './usePlayer';

const SCRUB_HOLD_MS = 500;
const FADE_MS = 400;

type CoverPalette = {
  base: string;
  deep: string;
  glow: string;
};

const DEFAULT_PALETTE: CoverPalette = {
  base: 'rgb(28, 34, 44)',
  deep: 'rgb(10, 12, 16)',
  glow: 'rgba(80, 130, 190, 0.35)',
};

const MAX_PALETTE_CACHE = 30;
const paletteCache = new Map<string, CoverPalette>();

function setPaletteCache(key: string, value: CoverPalette) {
  if (paletteCache.size >= MAX_PALETTE_CACHE) {
    const oldest = paletteCache.keys().next().value;
    if (oldest) paletteCache.delete(oldest);
  }
  paletteCache.set(key, value);
}

// Compute average album-cover color on a tiny 16x16 canvas and derive a rich, readable dark-mode backdrop
function useCoverPalette(artUrl: string | null): CoverPalette {
  const [palette, setPalette] = useState<CoverPalette>(() =>
    artUrl && paletteCache.has(artUrl) ? paletteCache.get(artUrl)! : DEFAULT_PALETTE,
  );

  useEffect(() => {
    if (!artUrl) {
      setPalette(DEFAULT_PALETTE);
      return;
    }
    const cached = paletteCache.get(artUrl);
    if (cached) {
      setPalette(cached);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 16, 16);
        const { data } = ctx.getImageData(0, 0, 16, 16);
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255;
          if (a < 0.1) continue;
          r += data[i] * a;
          g += data[i + 1] * a;
          b += data[i + 2] * a;
          count += a;
        }
        if (count === 0) return;

        let ar = r / count;
        let ag = g / count;
        let ab = b / count;

        // Slightly boost saturation and clamp brightness so white lyrics always have high contrast
        const gray = ar * 0.299 + ag * 0.587 + ab * 0.114;
        const sat = 1.25;
        ar = Math.min(255, Math.max(0, gray + (ar - gray) * sat));
        ag = Math.min(255, Math.max(0, gray + (ag - gray) * sat));
        ab = Math.min(255, Math.max(0, gray + (ab - gray) * sat));

        // Cap max luminance for comfortable OLED contrast while preserving the cover's true hue
        const maxLum = 118;
        const curLum = ar * 0.299 + ag * 0.587 + ab * 0.114;
        const scale = curLum > maxLum ? maxLum / curLum : curLum < 38 ? 46 / Math.max(12, curLum) : 1;

        const br = Math.round(Math.min(185, ar * scale));
        const bg = Math.round(Math.min(185, ag * scale));
        const bb = Math.round(Math.min(185, ab * scale));

        const dr = Math.round(br * 0.34);
        const dg = Math.round(bg * 0.34);
        const db = Math.round(bb * 0.34);

        const next: CoverPalette = {
          base: `rgb(${br}, ${bg}, ${bb})`,
          deep: `rgb(${dr}, ${dg}, ${db})`,
          glow: `rgba(${Math.min(255, Math.round(ar * 1.15))}, ${Math.min(255, Math.round(ag * 1.15))}, ${Math.min(255, Math.round(ab * 1.15))}, 0.42)`,
        };
        setPaletteCache(artUrl, next);
        setPalette(next);
      } catch {
        // ignore canvas errors
      }
    };
    img.src = artUrl;

    return () => {
      cancelled = true;
    };
  }, [artUrl]);

  return palette;
}

function stamp(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function Scrubber({ player, compact = false }: { player: Player; compact?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const hold = useRef<number | undefined>(undefined);
  const [scrub, setScrub] = useState<{ pct: number; held: boolean } | null>(null);

  const { positionMs, durationMs, seekTo } = player;
  const held = scrub?.held ?? false;
  const live = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
  const pct = scrub ? scrub.pct : live;
  const elapsed = durationMs > 0 ? pct * durationMs : positionMs;

  useEffect(() => () => window.clearTimeout(hold.current), []);

  const at = useCallback((clientX: number) => {
    const el = bar.current;
    if (!el) return 0;
    const { left, width } = el.getBoundingClientRect();
    return width > 0 ? Math.min(1, Math.max(0, (clientX - left) / width)) : 0;
  }, []);

  const grab = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    window.clearTimeout(hold.current);
    setScrub({ pct: at(e.clientX), held: true });
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (held) setScrub({ pct: at(e.clientX), held: true });
  };

  const release = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!held) return;
    const p = at(e.clientX);
    seekTo(p * durationMs);
    setScrub({ pct: p, held: false });
    hold.current = window.setTimeout(() => setScrub(null), SCRUB_HOLD_MS);
  };

  return (
    <div>
      <div
        ref={bar}
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        className={`relative ${compact ? 'h-5' : 'h-7'}`}
        style={{ touchAction: 'none' }}>
        <div
          className="absolute left-0 right-0 top-1/2 -translate-y-1/2 rounded-full bg-black/35 shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] transition-[height] duration-200 ease-out"
          style={{ height: held ? 10 : compact ? 6 : 8 }}
        />
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition-[height] duration-200 ease-out"
          style={{ width: `${pct * 100}%`, height: held ? 10 : compact ? 6 : 8 }}
        />
        <div
          className="absolute top-1/2 rounded-full bg-white shadow-[0_4px_14px_rgba(0,0,0,0.6)] transition-[opacity,transform] duration-200 ease-out"
          style={{
            left: `${pct * 100}%`,
            width: 20,
            height: 20,
            opacity: held ? 1 : 0,
            transform: `translate(-50%, -50%) scale(${held ? 1 : 0.6})`,
          }}
        />
      </div>
      <div className="flex justify-between font-mono text-[12px] tabular-nums text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.55)]">
        <span>{stamp(elapsed)}</span>
        <span>{durationMs > 0 ? stamp(durationMs) : ''}</span>
      </div>
    </div>
  );
}

// Apple Music style live synced scrolling lyrics panel with layered depth shadows
function LyricsPanel({
  lyrics,
  positionMs,
  onSeekTo,
}: {
  lyrics: LyricsState;
  positionMs: number;
  onSeekTo: (ms: number) => void;
}) {
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const synced = lyrics.data?.synced ?? null;
  const plain = lyrics.data?.plain ?? null;

  const activeIdx = useMemo(() => {
    if (!synced || synced.length === 0) return -1;
    const t = positionMs + 250;
    let idx = -1;
    for (let i = 0; i < synced.length; i++) {
      if (synced[i].startMs <= t) idx = i;
      else break;
    }
    return idx;
  }, [synced, positionMs]);

  useEffect(() => {
    if (activeIdx < 0) return;
    const el = lineRefs.current[activeIdx];
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeIdx]);

  if (lyrics.loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-white/75 [text-shadow:0_2px_10px_rgba(0,0,0,0.5)]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/25 border-t-white shadow-lg" />
        <span className="text-[18px] font-semibold">正在匹配同步歌词...</span>
      </div>
    );
  }

  if (lyrics.data?.instrumental) {
    return (
      <div className="grid h-full place-items-center text-[24px] font-bold text-white/70 [text-shadow:0_3px_14px_rgba(0,0,0,0.55)]">
        纯音乐 · 请欣赏
      </div>
    );
  }

  if (synced && synced.length > 0) {
    return (
      <div
        className="h-full overflow-y-auto px-3 py-28 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
        }}>
        <div className="flex flex-col gap-5">
          {synced.map((line, i) => {
            const isActive = i === activeIdx;
            const isPast = i < activeIdx;
            return (
              <button
                key={`${line.startMs}-${i}`}
                ref={el => {
                  lineRefs.current[i] = el;
                }}
                type="button"
                onClick={() => onSeekTo(line.startMs)}
                className="origin-left text-left font-display leading-snug transition-all duration-300 ease-out focus:outline-none"
                style={{
                  fontSize: isActive ? 29 : 22,
                  fontWeight: isActive ? 800 : 600,
                  color: isActive ? '#ffffff' : isPast ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.48)',
                  transform: isActive ? 'scale(1.02)' : 'scale(1)',
                  textShadow: isActive
                    ? '0 4px 20px rgba(0,0,0,0.62), 0 0 28px rgba(255,255,255,0.28)'
                    : '0 2px 10px rgba(0,0,0,0.45)',
                }}>
                {line.text}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (plain && plain.length > 0) {
    return (
      <div
        className="h-full overflow-y-auto px-3 py-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
        }}>
        <div className="flex flex-col gap-3.5">
          {plain.map((line, i) => (
            <p
              key={i}
              className="font-display text-[22px] font-semibold leading-snug text-white/85 [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
              {line}
            </p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid h-full place-items-center text-[20px] font-semibold text-white/55 [text-shadow:0_2px_10px_rgba(0,0,0,0.5)]">
      暂无歌词
    </div>
  );
}

export function NowPlaying({
  player,
  lyrics,
  showLyrics,
  onToggleLyrics,
  onDismiss,
}: {
  player: Player;
  lyrics: LyricsState;
  showLyrics: boolean;
  onToggleLyrics: () => void;
  onDismiss: () => void;
}) {
  const { track, playing, toggle, skip } = player;
  const palette = useCoverPalette(track?.artUrl ?? null);

  return (
    <div className="watch-stack-enter absolute inset-0 z-20 select-none bg-black">
      {/* Average album-cover color backdrop with smooth transitions and ambient depth */}
      <div
        className="relative flex h-full flex-col overflow-hidden px-7 pb-5 pt-5 transition-[background] duration-700"
        style={{
          background: `radial-gradient(circle at 22% 36%, ${palette.base} 0%, ${palette.deep} 82%)`,
        }}>
        {/* Radial-gradient ambient orb derived from average cover color (zero blur filter) */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full will-change-transform"
          style={{
            background: `radial-gradient(circle, ${palette.glow} 0%, transparent 68%)`,
            animation: 'orb-drift-a 16s ease-in-out infinite',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/45"
        />

        {/* Top-right floating buttons with crisp drop shadows */}
        <div className="absolute right-5 top-5 z-20 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleLyrics}
            aria-label="切换歌词"
            className={`flex h-10 items-center gap-1.5 rounded-full border px-4 text-[15px] font-bold shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all active:scale-95 ${
              showLyrics
                ? 'border-white/40 bg-white text-black'
                : 'border-white/20 bg-black/55 text-white'
            }`}>
            <IconBlockquote size={17} stroke={2.3} />
            <span>词</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="返回"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/55 text-white/90 shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform active:scale-90">
            <IconChevronDown size={22} stroke={2.2} />
          </button>
        </div>

        {showLyrics ? (
          /* Split Lyrics View: Strictly clipped Left Column + Elevated Cover Shadow | Right Synced Lyrics */
          <div className="relative z-10 flex min-h-0 flex-1 items-stretch gap-7 pt-1">
            <div className="flex w-[262px] shrink-0 flex-col justify-between overflow-hidden rounded-[28px] border border-white/14 bg-black/45 px-4 py-4 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]">
              {/* Elevated album artwork with deep layered shadow */}
              <div
                className="relative mx-auto aspect-square w-[176px] shrink-0 rounded-[20px]"
                style={{
                  boxShadow: `0 22px 46px rgba(0,0,0,0.68), 0 8px 18px rgba(0,0,0,0.5), 0 0 38px ${palette.glow}`,
                }}>
                <CrossFade contentKey={track?.artUrl ?? ''} timeout={FADE_MS}>
                  <Plate cover={track?.artUrl ? { url: track.artUrl } : null} />
                </CrossFade>
              </div>

              {/* Strictly clipped title & artist so Marquee NEVER overlaps lyrics */}
              <div className="mt-2.5 flex w-full min-w-0 flex-col overflow-hidden text-center">
                <div className="flex w-full min-w-0 overflow-hidden">
                  <Marquee
                    text={track?.title ?? '未在播放'}
                    className="font-display text-[22px] font-bold text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <div className="mt-0.5 flex w-full min-w-0 overflow-hidden">
                  <Marquee
                    text={track?.artist ?? ''}
                    className="text-[16px] font-semibold text-white/75 [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]"
                  />
                </div>
              </div>

              <div className="mt-2">
                <Scrubber player={player} compact />
                <div className="mt-1 flex items-center justify-center gap-7">
                  <button
                    type="button"
                    onClick={() => skip(-1)}
                    aria-label="上一首"
                    className="p-1.5 text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition-transform active:scale-90">
                    <IconPlayerSkipBackFilled size={30} />
                  </button>
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? '暂停' : '播放'}
                    className="relative grid h-12 w-12 place-items-center rounded-full bg-white text-black shadow-[0_10px_26px_rgba(0,0,0,0.55)] transition-transform active:scale-90">
                    <span
                      className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-200 ${playing ? 'opacity-100' : 'scale-75 opacity-0'}`}>
                      <IconPlayerPauseFilled size={26} />
                    </span>
                    <span
                      className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-200 ${playing ? 'scale-75 opacity-0' : 'opacity-100'}`}>
                      <IconPlayerPlayFilled size={26} className="translate-x-[1px]" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => skip(1)}
                    aria-label="下一首"
                    className="p-1.5 text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition-transform active:scale-90">
                    <IconPlayerSkipForwardFilled size={30} />
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Live Synced Lyrics */}
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden pr-2 pt-8">
              <LyricsPanel
                lyrics={lyrics}
                positionMs={player.positionMs}
                onSeekTo={player.seekTo}
              />
            </div>
          </div>
        ) : (
          /* Classic Big-Cover Now Playing View with Average-Color Backdrop & Rich Shadows */
          <>
            <div className="relative z-10 flex min-h-0 flex-1 items-center gap-8 pr-20">
              <div
                className="player-rise relative aspect-square h-full max-h-[250px] shrink-0 rounded-[20px]"
                style={{
                  boxShadow: `0 26px 56px rgba(0,0,0,0.7), 0 10px 24px rgba(0,0,0,0.5), 0 0 48px ${palette.glow}`,
                }}>
                <CrossFade contentKey={track?.artUrl ?? ''} timeout={FADE_MS}>
                  <Plate cover={track?.artUrl ? { url: track.artUrl } : null} />
                </CrossFade>
              </div>
              <div className="player-rise relative min-w-0 flex-1 overflow-hidden" style={{ animationDelay: '60ms' }}>
                <CrossFade
                  contentKey={`${track?.title ?? ''}|${track?.album ?? ''}|${track?.artist ?? ''}`}
                  timeout={FADE_MS}>
                  <div className="flex w-full min-w-0 flex-col overflow-hidden">
                    <div className="flex w-full min-w-0 overflow-hidden">
                      <Marquee
                        text={track?.title ?? 'nothing playing'}
                        className="font-display text-[42px] font-bold tracking-display text-white [text-shadow:0_4px_18px_rgba(0,0,0,0.55)]"
                      />
                    </div>
                    <div className="mt-1 flex w-full min-w-0 overflow-hidden">
                      <Marquee
                        text={track?.album ?? ''}
                        className="text-[24px] font-medium text-white/75 [text-shadow:0_2px_10px_rgba(0,0,0,0.5)]"
                      />
                    </div>
                    <div className="flex w-full min-w-0 overflow-hidden">
                      <Marquee
                        text={track?.artist ?? ''}
                        className="text-[24px] font-medium text-white/75 [text-shadow:0_2px_10px_rgba(0,0,0,0.5)]"
                      />
                    </div>
                  </div>
                </CrossFade>
              </div>
            </div>

            <div className="player-rise relative z-10 mt-2 shrink-0" style={{ animationDelay: '100ms' }}>
              <Scrubber player={player} />
              <div className="mt-1 flex items-center justify-center gap-12">
                <button
                  type="button"
                  onClick={() => skip(-1)}
                  aria-label="previous track"
                  className="p-2 text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition-transform duration-150 ease-out active:scale-[0.9]">
                  <IconPlayerSkipBackFilled size={40} />
                </button>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={playing ? 'pause' : 'play'}
                  className="relative grid h-16 w-16 place-items-center rounded-full bg-white text-black shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-transform duration-150 ease-out active:scale-[0.9]">
                  <span
                    className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-200 ease-out ${playing ? 'opacity-100' : 'scale-75 opacity-0'}`}>
                    <IconPlayerPauseFilled size={34} />
                  </span>
                  <span
                    className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-200 ease-out ${playing ? 'scale-75 opacity-0' : 'opacity-100'}`}>
                    <IconPlayerPlayFilled size={34} className="translate-x-[1.5px]" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => skip(1)}
                  aria-label="next track"
                  className="p-2 text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition-transform duration-150 ease-out active:scale-[0.9]">
                  <IconPlayerSkipForwardFilled size={40} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
