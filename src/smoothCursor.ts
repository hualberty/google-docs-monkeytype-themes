/**
 * Lets the cursor glide to its next place instead of jumping.
 *
 * A CSS transition would be simpler, but the browser then runs the move on the
 * graphics card and, for as long as it lasts, regroups whatever is drawn after
 * the cursor. That made sidebar text flash on every key. So we move it ourselves:
 * when Docs sets a new place, we push the cursor back to where it was with
 * `translate` (Docs only uses `transform`) and shrink that push to nothing.
 */
export type CursorSpeed = 'off' | 'slow' | 'medium' | 'fast';
/** Milliseconds per move: Monkeytype's "smooth caret" speeds. */
const MOVE_MS = { off: 0, slow: 150, medium: 100, fast: 85 };

type Point = { x: number; y: number };

export function createSmoothCursor() {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ms = 0;
  let cursor: HTMLElement | null = null;
  let place: Point | null = null;
  let push: Point = { x: 0, y: 0 };
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  /** Where Docs put the cursor, or null while it's hidden. */
  function readPlace(el: HTMLElement): Point | null {
    const [, x, y] = el.style.transform.match(/^translate\((-?[\d.]+)px, (-?[\d.]+)px\)$/) ?? [];
    return x === undefined || el.style.display === 'none' ? null : { x: Number(x), y: Number(y) };
  }

  function settle() {
    cancelAnimationFrame(frame);
    push = { x: 0, y: 0 };
    if (cursor?.style.translate) cursor.style.translate = '';
  }

  function onChange() {
    const to = readPlace(cursor!);
    const from = place;
    if (to && from && to.x === from.x && to.y === from.y) return; // e.g. our own change
    place = to;
    // Appearing somewhere new isn't a move.
    if (!to || !from || reducedMotion.matches) return settle();

    cancelAnimationFrame(frame);
    const start = { x: from.x + push.x - to.x, y: from.y + push.y - to.y };
    const began = performance.now();
    const step = () => {
      const left = 1 - (performance.now() - began) / ms;
      if (left <= 0) return settle();
      push = { x: start.x * left ** 2, y: start.y * left ** 2 }; // slows down at the end
      cursor!.style.translate = `${push.x}px ${push.y}px`;
      frame = requestAnimationFrame(step);
    };
    step();
  }

  const observer = new MutationObserver(onChange);
  function stop() {
    observer.disconnect();
    settle();
    cursor = place = null;
  }
  /** Docs creates the cursor some time after the page loads, so keep looking. */
  function find() {
    if (cursor?.isConnected) return;
    stop();
    cursor = document.getElementById('kix-current-user-cursor-caret')?.parentElement ?? null;
    if (!cursor) return;
    place = readPlace(cursor);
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
