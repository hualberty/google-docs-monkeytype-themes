/**
 * Lets the cursor glide to its next place instead of jumping.
 *
 * We do it the way Docs moves the cursor: by setting `transform`, in whole
 * pixels, several times instead of once. Sidebar text flashed on every key on a
 * screen at 150% scaling with a CSS transition, and with a separate `translate`
 * in fractions of a pixel.
 */
export type CursorSpeed = 'off' | 'slow' | 'medium' | 'fast';
/** Milliseconds per move: Monkeytype's "smooth caret" speeds. */
const MOVE_MS = { off: 0, slow: 150, medium: 100, fast: 85 };

type Point = { x: number; y: number };

export function createSmoothCursor() {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ms = 0;
  let cursor: HTMLElement | null = null;
  /** Where Docs wants the cursor, and where it is now. Null while it's hidden. */
  let target: Point | null = null;
  let shown: Point | null = null;
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  /** The place in the cursor's own `transform`, or null while it's hidden. */
  function readPlace(el: HTMLElement): Point | null {
    const [, x, y] = el.style.transform.match(/^translate\((-?[\d.]+)px, (-?[\d.]+)px\)$/) ?? [];
    return x === undefined || el.style.display === 'none' ? null : { x: Number(x), y: Number(y) };
  }
  const same = (a: Point | null, b: Point | null) => a?.x === b?.x && a?.y === b?.y;

  function show(at: Point) {
    shown = at;
    cursor!.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  /** Ends the current move, leaving the cursor where Docs wants it. */
  function settle() {
    cancelAnimationFrame(frame);
    if (cursor && target && !same(shown, target)) show(target);
  }

  function onChange() {
    const now = readPlace(cursor!);
    if (same(now, shown)) return; // our own step, or a change to something else
    if (same(now, target)) return show(shown!); // Docs repeated itself mid-move
    const from = shown;
    cancelAnimationFrame(frame);
    shown = target = now;
    // Appearing somewhere new isn't a move.
    if (!now || !from || reducedMotion.matches) return;

    const began = performance.now();
    const step = () => {
      const left = 1 - (performance.now() - began) / ms;
      if (left <= 0) return settle();
      const rest = left ** 2; // slows down at the end
      show({
        x: Math.round(now.x + (from.x - now.x) * rest),
        y: Math.round(now.y + (from.y - now.y) * rest),
      });
      frame = requestAnimationFrame(step);
    };
    step();
  }

  const observer = new MutationObserver(onChange);
  function stop() {
    observer.disconnect();
    settle();
    cursor = target = shown = null;
  }
  /** Docs creates the cursor some time after the page loads, so keep looking. */
  function find() {
    if (cursor?.isConnected) return;
    stop();
    cursor = document.getElementById('kix-current-user-cursor-caret')?.parentElement ?? null;
    if (!cursor) return;
    shown = target = readPlace(cursor);
    observer.observe(cursor, { attributes: true, attributeFilter: ['style'] });
  }

  return {
    setSpeed(speed: CursorSpeed) {
      ms = MOVE_MS[speed];
      clearInterval(timer);
      if (!ms) return stop();
      find();
      timer = setInterval(find, 1000);
    },
  };
}
