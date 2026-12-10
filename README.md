# WatchThing

A custom **BridgeThing** launcher for Spotify Car Thing (`800×480`), inspired by **Apple Watch (watchOS)** and **Teenage Engineering / Braun** industrial instruments. Adapted from [espeon/gyeonggi](https://github.com/espeon/gyeonggi).

## Screenshots

| Apple Watch Face (Default Home) | Smart Stack · 8h Weather Curve |
| :---: | :---: |
| ![Apple Watch Face](apps/gyeonggi/screenshots/01-apple-watch-face.png) | ![Smart Stack Weather Curve](apps/gyeonggi/screenshots/02-smart-stack-curve.png) |

| Apple Watch Honeycomb App Launcher | Now Playing · Synced Lyrics & Average-Color Backdrop |
| :---: | :---: |
| ![Apple Watch Honeycomb Apps](apps/gyeonggi/screenshots/03-apple-honeycomb-apps.png) | ![Now Playing Synced Lyrics](apps/gyeonggi/screenshots/04-now-playing-lyrics.png) |

| TE / Braun Industrial Instrument Face | TE / Braun Engineering Matrix Apps |
| :---: | :---: |
| ![TE Braun Face](apps/gyeonggi/screenshots/05-te-braun-face.png) | ![TE Braun Apps](apps/gyeonggi/screenshots/06-te-braun-apps.png) |

## Features

- **Dual Watch Faces** (swipe horizontally or press top key `5` / `m` to switch):
  - **Apple Watch Face (default)**: Large tabular clock (`146px`) with rolling minute/hour digits and seconds ring, real-time Toronto/GPS weather (Open-Meteo), full current-month calendar, living weather backdrop, Smart Stack (8-hour smooth spline curve + 5-day forecast + Now Playing), and Honeycomb / List App Launcher.
  - **TE / Braun Industrial Face**: Hardware-aligned top `1–4` color-coded keys, 60-segment mechanical second ruler, 20-segment LED temperature bar, oscilloscope hourly curve scrubbing with the rotary dial, Braun matrix calendar with dial month flipping, and Engineering Matrix / Inverted List App Launcher.
- **Synced Lyrics Now Playing**: BridgeThing native `client.lyrics.get()` with automatic LRCLIB fallback, album-art average-color backdrop, tap-to-seek lyrics, and layered elevation shadows.
- **Embedded 512MB / Mali-G31 Optimization**: Zero `backdrop-blur` or real-time Gaussian blur passes, GPU-only composited animations, memoized calendar/backdrop, and bounded caches.

## Controls

| Input | Apple Watch Face | TE / Braun Face | Smart Stack | App Launcher | Now Playing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Top Key 1** | Open Now Playing | Focus Clock | Hourly Curve | Quick-launch #1 | Prev Track |
| **Top Key 2** | Hourly Curve | Scrub Weather Curve | 5-Day Forecast | Quick-launch #2 | Next Track |
| **Top Key 3** | 5-Day Forecast | Flip Calendar Months | Now Playing / Apps | Quick-launch #3 | Toggle Lyrics |
| **Top Key 4** | Open App Launcher | Open App Launcher | Open App Launcher | Quick-launch #4 | Exit to Apps |
| **Top Key 5 (`m`)** | Switch Watch Face | Switch Watch Face | Refresh Weather | Grid / List Toggle | Toggle Lyrics |
| **Rotary Dial** | Open Smart Stack | Scrub / Flip Month | Switch Cards | Select App | Seek ±10s |
| **Dial Press (`Enter`)** | Open App Launcher | Apps / Today / Stack | Action / Refresh | Launch App | Play / Pause |
| **Back (`Escape`)** | Open App Launcher | Open App Launcher | Back to Face | Back to Face | Close Player |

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
