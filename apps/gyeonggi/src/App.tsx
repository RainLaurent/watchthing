import { BridgethingClient, type ConnectionState } from '@bridgething/client';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { daemonUrl } from './daemon';
import { WatchApps as TeBraunApps, type AppViewMode as TeAppViewMode } from './faces/TeBraunApps';
import { WatchFace as TeBraunFace, type HomeFocus } from './faces/TeBraunFace';
import { SmartStack as TeBraunStack } from './faces/TeBraunStack';
import { WATCH_FACES, type WatchFaceId } from './faces/types';
import { cachedCover, fetchCover } from './icons';
import { MOCK, mockApps, type AppEntry } from './mock';
import { NowPlaying } from './NowPlaying';
import { SmartStack as AppleStack, type StackCardId } from './SmartStack';
import { Toast } from './Toast';
import { useClock } from './useClock';
import { useControls, type PresetKey } from './useControls';
import { useLyrics } from './useLyrics';
import { usePlayer } from './usePlayer';
import { useToast } from './useToast';
import { useWeather } from './useWeather';
import { WatchApps as AppleApps, type AppleAppViewMode } from './WatchApps';
import { WatchFace as AppleFace } from './WatchFace';

type ActiveView = 'home' | 'stack' | 'apps';

const SEEK_STEP = 10_000;
const FACE_KEY = 'watchthing_face_v1';
const APPLE_VIEW_MODE_KEY = 'watchthing_apple_app_view_v1';
const TE_VIEW_MODE_KEY = 'watchthing_te_app_view_v1';

// Built-in / stock BridgeThing Weather app is replaced by our native home weather & forecast
const HIDDEN_APP_IDS = new Set(['019e6701-13f8-71b5-ba04-81f347137de2']);
function isHiddenSystemApp(app: { id: string; name: string }): boolean {
  if (HIDDEN_APP_IDS.has(app.id.toLowerCase())) return true;
  return /^weather$/i.test(app.name.trim()) || app.name.trim() === '天气';
}

export default function App() {
  const client = useMemo(() => (MOCK ? null : new BridgethingClient({ url: daemonUrl() })), []);
  const [conn, setConn] = useState<ConnectionState>(client?.connectionState ?? 'open');
  const [apps, setApps] = useState<AppEntry[]>(() => (MOCK ? mockApps() : []));
  const [loaded, setLoaded] = useState(MOCK);

  // Saved Watch Faces (default active: 'apple'; 'te-braun' saved in gallery)
  const [faceId, setFaceId] = useState<WatchFaceId>(() => {
    try {
      const saved = localStorage.getItem(FACE_KEY);
      if (saved === 'apple' || saved === 'te-braun') return saved;
    } catch {
      // ignore
    }
    return 'apple';
  });

  const [view, setView] = useState<ActiveView>('home');
  const [teFocus, setTeFocus] = useState<HomeFocus>('weather');
  const [hourCursor, setHourCursor] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);

  const [stackIndex, setStackIndex] = useState(0);
  const [selectedApp, setSelectedApp] = useState(0);
  const [launching, setLaunching] = useState<string | null>(null);
  const [audio, setAudio] = useState(false);
  const [showLyrics, setShowLyrics] = useState(true);

  const [appleAppView, setAppleAppView] = useState<AppleAppViewMode>(() => {
    try {
      return localStorage.getItem(APPLE_VIEW_MODE_KEY) === 'list' ? 'list' : 'honeycomb';
    } catch {
      return 'honeycomb';
    }
  });
  const [teAppView, setTeAppView] = useState<TeAppViewMode>(() => {
    try {
      return localStorage.getItem(TE_VIEW_MODE_KEY) === 'list' ? 'list' : 'matrix';
    } catch {
      return 'matrix';
    }
  });

  const { message: toast, say } = useToast();
  const lastLaunch = useRef(0);
  const swipeRef = useRef<{ id: number; startX: number; startY: number } | null>(null);

  const clock = useClock(client);
  const weather = useWeather(client, clock.tzIana);
  const player = usePlayer(client, audio);
  const lyrics = useLyrics(client, player.track, player.durationMs, audio);

  const maxHourIndex = Math.max(0, Math.min(7, (weather.data?.hourly.length ?? 1) - 1));

  const stackCards = useMemo<StackCardId[]>(() => {
    const list: StackCardId[] = ['hourly', 'daily'];
    if (player.track) list.push('audio');
    list.push('apps');
    return list;
  }, [player.track]);

  useEffect(() => {
    setStackIndex(idx => Math.min(idx, Math.max(0, stackCards.length - 1)));
  }, [stackCards.length]);

  useEffect(() => {
    setHourCursor(c => Math.min(c, maxHourIndex));
  }, [maxHourIndex]);

  const loadApps = useCallback(async () => {
    if (!client) return;
    const res = await client.webapp.list();
    setLoaded(true);
    if (!res.ok) return;
    const infos = res.response.webapps
      .filter(info => !isHiddenSystemApp(info))
      .sort((a, b) => a.name.localeCompare(b.name));
    setApps(
      infos.map(i => ({
        id: i.id,
        name: i.name,
        description: i.description,
        cover: cachedCover(i.id) ?? null,
      })),
    );
    for (const info of infos) {
      const cover = await fetchCover(client, info.id);
      if (cover) {
        setApps(prev => prev.map(a => (a.id === info.id ? { ...a, cover } : a)));
      }
    }
  }, [client]);

  useEffect(() => {
    if (!client) return;
    const offConn = client.on(e => {
      if (e.type === 'open' || e.type === 'close' || e.type === 'connecting') {
        setConn(client.connectionState);
      }
      if (e.type === 'open') void loadApps();
    });
    const offInstalled = client.webapp.onWebappInstalled(() => void loadApps());
    const offUninstalled = client.webapp.onWebappUninstalled(() => void loadApps());
    void loadApps();
    return () => {
      offConn();
      offInstalled();
      offUninstalled();
    };
  }, [client, loadApps]);

  useEffect(() => {
    setSelectedApp(s => Math.min(s, Math.max(0, apps.length - 1)));
  }, [apps.length]);

  const cycleFace = useCallback(
    (dir: 1 | -1 = 1) => {
      setFaceId(prev => {
        const curIdx = WATCH_FACES.findIndex(f => f.id === prev);
        const nextMeta = WATCH_FACES[(curIdx + dir + WATCH_FACES.length) % WATCH_FACES.length];
        try {
          localStorage.setItem(FACE_KEY, nextMeta.id);
        } catch {
          // ignore
        }
        say(`表盘 · ${nextMeta.name}`);
        return nextMeta.id;
      });
    },
    [say],
  );

  const toggleAppViewMode = useCallback(() => {
    if (faceId === 'te-braun') {
      setTeAppView(prev => {
        const next: TeAppViewMode = prev === 'matrix' ? 'list' : 'matrix';
        try {
          localStorage.setItem(TE_VIEW_MODE_KEY, next);
        } catch {
          // ignore
        }
        say(next === 'matrix' ? 'MODE · MATRIX' : 'MODE · LIST');
        return next;
      });
    } else {
      setAppleAppView(prev => {
        const next: AppleAppViewMode = prev === 'honeycomb' ? 'list' : 'honeycomb';
        try {
          localStorage.setItem(APPLE_VIEW_MODE_KEY, next);
        } catch {
          // ignore
        }
        say(next === 'honeycomb' ? '蜂窝网格视图' : '列表视图');
        return next;
      });
    }
  }, [faceId, say]);

  const launchApp = useCallback(
    (index: number) => {
      const app = apps[index];
      if (!app) return;
      const now = performance.now();
      if (now - lastLaunch.current < 400) return;
      lastLaunch.current = now;
      setLaunching(app.id);
      window.setTimeout(() => setLaunching(cur => (cur === app.id ? null : cur)), 700);
      if (!client) return say(`模拟打开 ${app.name}`);
      void client.webapp.activate({ id: app.id }).then(res => {
        if (!res.ok) say(`无法打开 ${app.name}`);
      });
    },
    [apps, client, say],
  );

  const openApps = useCallback(() => setView('apps'), []);
  const openStack = useCallback((initialIdx = 0) => {
    setStackIndex(initialIdx);
    setView('stack');
  }, []);
  const openStackHome = useCallback(() => openStack(0), [openStack]);
  const openAudio = useCallback(() => setAudio(true), []);
  const nextFace = useCallback(() => cycleFace(1), [cycleFace]);
  const resetMonth = useCallback(() => setMonthOffset(0), []);
  const backHome = useCallback(() => setView('home'), []);

  // Apple Watch horizontal swipe on Home screen switches Watch Faces
  const onHomePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (view !== 'home' || audio) return;
      swipeRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY };
    },
    [view, audio],
  );

  const onHomePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const s = swipeRef.current;
      if (!s || s.id !== e.pointerId) return;
      swipeRef.current = null;
      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;
      if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        cycleFace(dx < 0 ? 1 : -1);
      }
    },
    [cycleFace],
  );

  const handlePreset = useCallback(
    (key: PresetKey) => {
      if (audio) {
        if (key === 1) player.skip(-1);
        else if (key === 2) player.skip(1);
        else if (key === 3) {
          setShowLyrics(v => !v);
        } else if (key === 4) {
          setAudio(false);
          openApps();
        }
        return;
      }
      if (view === 'home') {
        if (faceId === 'te-braun') {
          if (key === 1) {
            setTeFocus('clock');
            setHourCursor(0);
            setMonthOffset(0);
            say('01 · CLOCK');
          } else if (key === 2) {
            setTeFocus('weather');
            say('02 · WEATHER SCRUB');
          } else if (key === 3) {
            setTeFocus('calendar');
            say('03 · CALENDAR');
          } else if (key === 4) {
            openApps();
          }
        } else {
          // Apple Watch face: 1=NowPlaying, 2=Hourly Curve, 3=5-Day Forecast, 4=Apps (face switching stays on M / swipe)
          if (key === 1) {
            if (player.track) setAudio(true);
            else say('暂无正在播放');
          } else if (key === 2) {
            openStack(0);
          } else if (key === 3) {
            openStack(1);
          } else if (key === 4) {
            openApps();
          }
        }
      } else if (view === 'stack') {
        if (key === 4) {
          openApps();
        } else {
          const idx = key - 1;
          if (idx < stackCards.length) setStackIndex(idx);
          else openApps();
        }
      } else if (view === 'apps') {
        const idx = key - 1;
        if (idx < apps.length) {
          setSelectedApp(idx);
          launchApp(idx);
        }
      }
    },
    [audio, player, view, faceId, stackCards.length, apps.length, openApps, openStack, launchApp, say],
  );

  useControls({
    onNext: () => {
      if (audio) {
        player.seekBy(SEEK_STEP);
        return;
      }
      if (view === 'home') {
        if (faceId === 'te-braun') {
          if (teFocus === 'weather') {
            if (hourCursor >= maxHourIndex) openStack(1);
            else setHourCursor(c => Math.min(maxHourIndex, c + 1));
          } else if (teFocus === 'calendar') {
            setMonthOffset(m => Math.min(12, m + 1));
          } else {
            openStack(0);
          }
        } else {
          openStack(0);
        }
      } else if (view === 'stack') {
        if (faceId === 'te-braun' && stackCards[stackIndex] === 'hourly' && hourCursor < maxHourIndex) {
          setHourCursor(c => Math.min(maxHourIndex, c + 1));
        } else {
          setStackIndex(i => Math.min(stackCards.length - 1, i + 1));
        }
      } else if (view === 'apps' && apps.length > 0) {
        setSelectedApp(s => Math.min(apps.length - 1, s + 1));
      }
    },
    onPrevious: () => {
      if (audio) {
        player.seekBy(-SEEK_STEP);
        return;
      }
      if (view === 'home') {
        if (faceId === 'te-braun') {
          if (teFocus === 'weather') {
            setHourCursor(c => Math.max(0, c - 1));
          } else if (teFocus === 'calendar') {
            setMonthOffset(m => Math.max(-12, m - 1));
          }
        }
      } else if (view === 'stack') {
        if (faceId === 'te-braun' && stackCards[stackIndex] === 'hourly' && hourCursor > 0) {
          setHourCursor(c => Math.max(0, c - 1));
        } else if (stackIndex <= 0) {
          backHome();
        } else {
          setStackIndex(i => Math.max(0, i - 1));
        }
      } else if (view === 'apps' && apps.length > 0) {
        setSelectedApp(s => Math.max(0, s - 1));
      }
    },
    onSelect: () => {
      if (audio) {
        player.toggle();
        return;
      }
      if (view === 'home') {
        if (faceId === 'te-braun') {
          if (teFocus === 'calendar' && monthOffset !== 0) {
            setMonthOffset(0);
            say('CAL · TODAY');
          } else if (teFocus === 'weather' && hourCursor > 0) {
            openStack(0);
          } else {
            openApps();
          }
        } else {
          openApps();
        }
      } else if (view === 'stack') {
        const card = stackCards[stackIndex];
        if (card === 'apps') openApps();
        else if (card === 'audio') setAudio(true);
        else {
          weather.refresh();
          say(faceId === 'te-braun' ? 'SYNC WEATHER' : '正在刷新天气');
        }
      } else if (view === 'apps') {
        launchApp(selectedApp);
      }
    },
    onBack: () => {
      if (audio) {
        setAudio(false);
        return;
      }
      if (view === 'home') {
        openApps();
      } else {
        backHome();
      }
    },
    onMode: () => {
      if (audio) {
        setShowLyrics(v => !v);
        return;
      }
      if (view === 'home') {
        cycleFace(1);
      } else if (view === 'apps') {
        toggleAppViewMode();
      } else if (view === 'stack') {
        weather.refresh();
        say(faceId === 'te-braun' ? 'SYNC WEATHER' : '正在刷新天气');
      }
    },
    onPreset: handlePreset,
  });

  const isTe = faceId === 'te-braun';

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-black select-none"
      onPointerDown={onHomePointerDown}
      onPointerUp={onHomePointerUp}
      onPointerCancel={() => {
        swipeRef.current = null;
      }}>
      {view === 'home' &&
        (isTe ? (
          <TeBraunFace
            clock={clock}
            weather={weather}
            player={player}
            conn={conn}
            focus={teFocus}
            hourCursor={hourCursor}
            monthOffset={monthOffset}
            onSetFocus={setTeFocus}
            onSetHourCursor={setHourCursor}
            onResetMonth={resetMonth}
            onOpenApps={openApps}
            onOpenStack={openStackHome}
            onOpenAudio={openAudio}
            onNextFace={nextFace}
          />
        ) : (
          <AppleFace
            clock={clock}
            weather={weather}
            player={player}
            conn={conn}
            onOpenApps={openApps}
            onOpenStack={openStackHome}
            onOpenAudio={openAudio}
            onNextFace={nextFace}
          />
        ))}

      {view === 'stack' &&
        (isTe ? (
          <TeBraunStack
            clock={clock}
            weather={weather}
            player={player}
            apps={apps}
            cards={stackCards}
            activeIndex={stackIndex}
            hourCursor={hourCursor}
            onSelectCard={setStackIndex}
            onSetHourCursor={setHourCursor}
            onBackToFace={backHome}
            onOpenApps={openApps}
            onOpenAudio={() => setAudio(true)}
          />
        ) : (
          <AppleStack
            clock={clock}
            weather={weather}
            player={player}
            apps={apps}
            cards={stackCards}
            activeIndex={stackIndex}
            onSelectCard={setStackIndex}
            onBackToFace={backHome}
            onOpenApps={openApps}
            onOpenAudio={() => setAudio(true)}
          />
        ))}

      {view === 'apps' &&
        (isTe ? (
          <TeBraunApps
            apps={apps}
            loaded={loaded}
            conn={conn}
            selected={selectedApp}
            launching={launching}
            viewMode={teAppView}
            clock={clock}
            onSelectIndex={setSelectedApp}
            onLaunch={launchApp}
            onToggleViewMode={toggleAppViewMode}
            onBack={backHome}
          />
        ) : (
          <AppleApps
            apps={apps}
            loaded={loaded}
            conn={conn}
            selected={selectedApp}
            launching={launching}
            viewMode={appleAppView}
            clock={clock}
            onSelectIndex={setSelectedApp}
            onLaunch={launchApp}
            onToggleViewMode={toggleAppViewMode}
            onBack={backHome}
          />
        ))}

      {audio && (
        <NowPlaying
          player={player}
          lyrics={lyrics}
          showLyrics={showLyrics}
          onToggleLyrics={() => setShowLyrics(v => !v)}
          onDismiss={() => setAudio(false)}
        />
      )}

      <Toast message={toast} variant={faceId} />
    </div>
  );
}
