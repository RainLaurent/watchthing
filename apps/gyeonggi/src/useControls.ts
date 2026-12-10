import { useEffect, useRef } from 'react';

export type PresetKey = 1 | 2 | 3 | 4;

export type Controls = {
  onNext: () => void;
  onPrevious: () => void;
  onSelect: () => void;
  onMode?: () => void;
  onBack?: () => void;
  onPreset?: (preset: PresetKey) => void;
};

// The rotary is a REL_HWHEEL encoder with steps-per-period=2, so Chromium
// delivers one physical notch as roughly 106 (two ticks of ~53).
// Quantize to the nominal notch and cap steps per event.
const NOMINAL = 106;
const MAX_STEPS = 5;

export function useControls(controls: Controls) {
  const handlers = useRef<Controls>(controls);
  handlers.current = controls;

  useEffect(() => {
    let acc = 0;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) return;
      acc += e.deltaX;
      let steps = Math.round(Math.abs(acc) / NOMINAL);
      if (steps > MAX_STEPS) steps = MAX_STEPS;
      if (steps === 0) return;
      // Use accumulated sign so small reverse jitter never fires the wrong direction
      const dir = Math.sign(acc) as 1 | -1;
      acc -= dir * steps * NOMINAL;
      for (let i = 0; i < steps; i++) {
        if (dir === 1) handlers.current.onNext();
        else handlers.current.onPrevious();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;

      // Prevent Chromium from also synthesizing a click on whatever <button>
      // was last tapped on the touchscreen when hardware keys are pressed.
      if (e.key === 'Enter') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handlers.current.onSelect();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handlers.current.onBack?.();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handlers.current.onMode?.();
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        handlers.current.onPreset?.(Number(e.key) as PresetKey);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        handlers.current.onNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        handlers.current.onPrevious();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}
