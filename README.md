# WatchThing

A custom **BridgeThing** launcher for Spotify Car Thing (`800×480`), inspired by **Apple Watch (watchOS)** and **Teenage Engineering / Braun** industrial instruments. Forked/adapted from [espeon/gyeonggi](https://github.com/espeon/gyeonggi).

## Features

- **Dual Watch Faces** (swipe horizontally or press top key `5` / `m` to switch):
  - **Apple Watch Face (default)**: Large tabular clock with rolling minute/hour digits and seconds ring, real-time Toronto/GPS weather (Open-Meteo), full current-month calendar, living weather backdrop, Smart Stack (8-hour smooth spline curve + 5-day forecast + Now Playing), and Honeycomb / List App Launcher.
  - **TE / Braun Industrial Face**: Hardware-aligned top `1–4` color-coded keys, 60-segment mechanical second ruler, 20-segment LED temperature bar, oscilloscope hourly curve scrubbing with the rotary dial, Braun matrix calendar with dial month flipping, and Matrix / Inverted List App Launcher.
- **Synced Lyrics Now Playing**: BridgeThing native `client.lyrics.get()` with automatic LRCLIB fallback, album-art average-color backdrop, tap-to-seek lyrics, and layered elevation shadows.
- **Embedded 512MB / Mali-G31 Optimization**: Zero `backdrop-blur` or real-time Gaussian blur passes, GPU-only composited animations, memoized calendar/backdrop, and bounded caches.

## Develop & Deploy

```sh
bun install
bun run --cwd apps/gyeonggi typecheck
bun run --cwd apps/gyeonggi build
bun run --cwd apps/gyeonggi push -- --skip-build
```

Revert the launcher slot back to BridgeThing default:

```sh
bun run --cwd apps/gyeonggi push -- --release
```
