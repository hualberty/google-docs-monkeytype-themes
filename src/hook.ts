/**
 * The draw hook. Docs paints its pages by calling canvas methods, such as
 * "fill this rectangle white" and "paint this text black". We wrap those
 * methods and swap the color, only on Docs' page canvases and only during the
 * call, so Docs never sees a color it didn't set.
 *
 * Privacy: these methods also receive the document's text. This file never
 * reads, stores or sends it; the arguments are passed on untouched.
 */
import { mixHex } from './color';
import { PAGELESS, PAPER_VAR, TILE_CLASS, type HookState } from './messages';
import { formatPaint, mapBackground, mapInk, mapOverlay, parsePaint } from './recolor';
import type { Theme } from './theme';

/** Filled rectangles this thin are lines (underlines, rules), not backgrounds. */
const LINE_THICKNESS = 3;
/** Smaller images (in document pixels) are icons, such as those in smart chips. */
export const ICON_SIZE = 32;
/** Oldest backgrounds are forgotten past this many, so memory stays bounded. */
const MAX_BACKGROUNDS = 2000;

type Ctx = CanvasRenderingContext2D;

interface Background {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The color Docs drew, and the color we drew instead. */
  from: string;
  to: string;
}

const PAPER = '#ffffff';

/**
 * In some browsers (seen in Firefox) Docs sometimes draws the page's color as
 * an SVG rectangle behind a see-through canvas, instead of on the canvas.
 */
const PAGE_CLASS = 'kix-page-paginated';
const PAPER_RECT = `:scope > .${TILE_CLASS}:first-child > svg > rect`;

export interface Hook {
  /** Changes the theme or options and has Docs repaint. */
  update(state: HookState): void;
}

export function installHook(): Hook {
  const proto = CanvasRenderingContext2D.prototype;
  const unwrappedFillRect = proto.fillRect;
  let theme: Theme | null = null;
  let whiteImages = false;
  let cache = new Map<string, string>();
  const backgrounds = new WeakMap<HTMLCanvasElement, Background[]>();
  let papers = new WeakMap<HTMLCanvasElement, { from: string; to: string }>();
  /** Where the current path started, to know what a line is drawn on. */
  const pathStart = new WeakMap<Ctx, [number, number]>();

  const active = (ctx: Ctx) => theme !== null && ctx.canvas.classList.contains(TILE_CLASS);

  const cached = (key: string, make: () => string) => {
    let value = cache.get(key);
    if (value === undefined) {
      if (cache.size > 5000) cache.clear();
      cache.set(key, (value = make()));
    }
    return value;
  };

  const listFor = (ctx: Ctx) => {
    let list = backgrounds.get(ctx.canvas);
    if (!list) backgrounds.set(ctx.canvas, (list = []));
    return list;
  };

  const box = (ctx: Ctx, x: number, y: number, w: number, h: number) => {
    const m = ctx.getTransform();
    const xs = [m.a * x + m.c * y + m.e, m.a * (x + w) + m.c * (y + h) + m.e];
    const ys = [m.b * x + m.d * y + m.f, m.b * (x + w) + m.d * (y + h) + m.f];
    return {
      left: Math.min(...xs),
      top: Math.min(...ys),
      right: Math.max(...xs),
      bottom: Math.max(...ys),
    };
  };

  /** Forget backgrounds that something new has fully covered. */
  const dropCovered = (ctx: Ctx, b: Omit<Background, 'from' | 'to'>) => {
    const kept = listFor(ctx).filter(
      (o) => o.left < b.left || o.top < b.top || o.right > b.right || o.bottom > b.bottom,
    );
    backgrounds.set(ctx.canvas, kept);
    return kept;
  };

  /** The topmost background at a point, before and after recoloring. */
  const under = (ctx: Ctx, x: number, y: number): { from: string; to: string } => {
    const p = box(ctx, x, y, 0, 0);
    const list = listFor(ctx);
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]!;
      if (p.left >= b.left && p.left <= b.right && p.top >= b.top && p.top <= b.bottom) return b;
    }
    return paper(ctx);
  };

  /** The page, when Docs draws it as something other than canvas. Recolors it. */
  const paper = (ctx: Ctx): { from: string; to: string } => {
    const known = papers.get(ctx.canvas);
    if (known) return known;
    const rect = ctx.canvas.closest(`.${PAGE_CLASS}`)?.querySelector<SVGElement>(PAPER_RECT);
    const pageless = rect ? null : ctx.canvas.closest<HTMLElement>(PAGELESS);
    const paint = parsePaint(rect?.getAttribute('fill') ?? pageless?.style.backgroundColor ?? '');
    if (paint?.alpha !== 1) return { from: PAPER, to: theme!.bg };
    const found = { from: paint.hex, to: mapBackground(paint.hex, theme!) };
    if (rect) rect.style.fill = found.to;
    else pageless!.style.setProperty(PAPER_VAR, found.to);
    papers.set(ctx.canvas, found);
    return found;
  };

  const ink = (ctx: Ctx, style: unknown, x: number, y: number): string | null => {
    const paint = typeof style === 'string' ? parsePaint(style) : null;
    if (!paint) return null; // a gradient or pattern: leave it alone
    const { from, to } = under(ctx, x, y);
    return cached(`ink ${style} ${from} ${to}`, () =>
      formatPaint({ hex: mapInk(paint.hex, from, to, theme!), alpha: paint.alpha }),
    );
  };

  /** Records a filled rectangle as a background and returns its new color. */
  const background = (ctx: Ctx, x: number, y: number, w: number, h: number): string | null => {
    const style = ctx.fillStyle;
    const paint = typeof style === 'string' ? parsePaint(style) : null;
    if (!paint) return null;
    const solid = paint.alpha === 1;
    const color = cached(`bg ${style}`, () =>
      formatPaint(
        solid ? { hex: mapBackground(paint.hex, theme!), alpha: 1 } : mapOverlay(paint, theme!),
      ),
    );
    const mapped = parsePaint(color)!;
    const b = box(ctx, x, y, w, h);
    const below = solid ? null : under(ctx, x + w / 2, y + h / 2);
    const list = solid ? dropCovered(ctx, b) : listFor(ctx);
    list.push({
      ...b,
      from: below ? mixHex(below.from, paint.hex, paint.alpha) : paint.hex,
      to: below ? mixHex(below.to, mapped.hex, mapped.alpha) : mapped.hex,
    });
    if (list.length > MAX_BACKGROUNDS) list.splice(0, MAX_BACKGROUNDS / 2);
    return color;
  };

  /**
   * Replaces a drawing method. `pick` returns the color to use for this call,
   * or null to leave it alone. Whatever goes wrong in here, Docs still draws.
   */
  const wrap = <A extends unknown[]>(
    name: keyof Ctx,
    prop: 'fillStyle' | 'strokeStyle',
    pick: (ctx: Ctx, args: A) => string | null,
  ) => {
    const original = proto[name] as (...args: A) => unknown;
    (proto as unknown as Record<string, unknown>)[name] = function (this: Ctx, ...args: A) {
      let color: string | null = null;
      try {
        if (active(this)) color = pick(this, args);
      } catch {
        color = null;
      }
      if (color === null) return original.apply(this, args);
      const before = this[prop];
      this[prop] = color;
      try {
        return original.apply(this, args);
      } finally {
        this[prop] = before;
      }
    };
  };

  // Look just inside the text's start, above the baseline.
  type TextArgs = [text: string, x: number, y: number, maxWidth?: number];
  wrap<TextArgs>('fillText', 'fillStyle', (c, [, x, y]) => ink(c, c.fillStyle, x + 1, y - 2));
  wrap<TextArgs>('strokeText', 'strokeStyle', (c, [, x, y]) => ink(c, c.strokeStyle, x + 1, y - 2));

  type RectArgs = [x: number, y: number, w: number, h: number];
  wrap<RectArgs>('fillRect', 'fillStyle', (c, [x, y, w, h]) =>
    Math.min(Math.abs(w), Math.abs(h)) <= LINE_THICKNESS
      ? ink(c, c.fillStyle, x + w / 2, y + h / 2)
      : background(c, x, y, w, h),
  );
  wrap<RectArgs>('strokeRect', 'strokeStyle', (c, [x, y]) => ink(c, c.strokeStyle, x, y));

  const atPath = (c: Ctx, style: unknown) => ink(c, style, ...(pathStart.get(c) ?? [0, 0]));
  wrap('stroke', 'strokeStyle', (c) => atPath(c, c.strokeStyle));
  wrap('fill', 'fillStyle', (c) => atPath(c, c.fillStyle));

  /** Runs `see` before a method that needs no recoloring. */
  const observe = <A extends unknown[]>(name: keyof Ctx, see: (ctx: Ctx, args: A) => void) => {
    const original = proto[name] as (...args: A) => unknown;
    (proto as unknown as Record<string, unknown>)[name] = function (this: Ctx, ...args: A) {
      try {
        if (active(this)) see(this, args);
      } catch {
        // Never let bookkeeping stop Docs from drawing.
      }
      return original.apply(this, args);
    };
  };
  observe<[number, number]>('moveTo', (c, [x, y]) => pathStart.set(c, [x, y]));
  observe<RectArgs>('rect', (c, [x, y]) => pathStart.set(c, [x, y]));
  observe<RectArgs>('clearRect', (c, [x, y, w, h]) => {
    dropCovered(c, box(c, x, y, w, h));
    // Every repaint starts with a clear, so look at the page's color again.
    papers.delete(c.canvas);
    paper(c);
  });

  const drawImage = proto.drawImage as (...args: unknown[]) => void;
  /** Paints white where an image is about to go. */
  const whiteUnder = (ctx: Ctx, args: unknown[]) => {
    // drawImage(image, [4 numbers for the part to use,] x, y [, width, height])
    const [x, y, w, h] = (args.length === 9 ? args.slice(5) : args.slice(1)) as number[];
    if (!w || !h || Math.min(Math.abs(w), Math.abs(h)) < ICON_SIZE) return;
    const before = ctx.fillStyle;
    ctx.fillStyle = PAPER;
    unwrappedFillRect.call(ctx, x!, y!, w, h);
    ctx.fillStyle = before;
    // Text drawn on top of the image has to be readable on white.
    listFor(ctx).push({ ...box(ctx, x!, y!, w, h), from: PAPER, to: PAPER });
  };
  proto.drawImage = function (this: Ctx, ...args: unknown[]) {
    try {
      if (whiteImages && active(this)) whiteUnder(this, args);
    } catch {
      // Never let this stop Docs from drawing.
    }
    return drawImage.apply(this, args);
  };

  return {
    update(next) {
      theme = next.theme;
      whiteImages = next.whiteImages;
      cache = new Map();
      papers = new WeakMap();
      for (const page of document.querySelectorAll(`.${PAGE_CLASS}`)) {
        page.querySelector<SVGElement>(PAPER_RECT)?.style.removeProperty('fill');
      }
      document.querySelector<HTMLElement>(PAGELESS)?.style.removeProperty(PAPER_VAR);
      // The browser's own signal that a canvas lost its drawing. Docs answers
      // by painting every page again, now through the new theme.
      for (const canvas of document.querySelectorAll(`canvas.${TILE_CLASS}`)) {
        canvas.dispatchEvent(new Event('contextlost'));
        canvas.dispatchEvent(new Event('contextrestored'));
      }
    },
  };
}
