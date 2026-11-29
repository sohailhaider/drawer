import type {
  BindSide,
  Binding,
  Box,
  Camera,
  Element,
  Handle,
  LineElement,
  PenElement,
  Point,
  Side,
} from "./types";

export const HANDLE_SIZE = 8;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function screenToWorld(p: Point, cam: Camera): Point {
  return { x: p.x / cam.zoom + cam.x, y: p.y / cam.zoom + cam.y };
}

export function worldToScreen(p: Point, cam: Camera): Point {
  return { x: (p.x - cam.x) * cam.zoom, y: (p.y - cam.y) * cam.zoom };
}

/** Normalized bounding box of a single element (handles negative w/h). */
export function bounds(el: Element): Box {
  return normalizeBox({ x: el.x, y: el.y, w: el.w, h: el.h });
}

export function normalizeBox(b: Box): Box {
  return {
    x: b.w < 0 ? b.x + b.w : b.x,
    y: b.h < 0 ? b.y + b.h : b.y,
    w: Math.abs(b.w),
    h: Math.abs(b.h),
  };
}

export function boundsOfMany(els: Element[]): Box | null {
  if (els.length === 0) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const el of els) {
    const b = bounds(el);
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function expandBox(b: Box, by: number): Box {
  return { x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 };
}

export function pointInBox(p: Point, b: Box, pad = 0): boolean {
  return (
    p.x >= b.x - pad &&
    p.x <= b.x + b.w + pad &&
    p.y >= b.y - pad &&
    p.y <= b.y + b.h + pad
  );
}

export function boxesIntersect(a: Box, b: Box): boolean {
  return !(
    a.x + a.w < b.x ||
    b.x + b.w < a.x ||
    a.y + a.h < b.y ||
    b.y + b.h < a.y
  );
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** True when the point is on (or inside) the element, within `tol` world units. */
export function hitTest(el: Element, p: Point, tol: number): boolean {
  const b = bounds(el);
  switch (el.type) {
    case "line":
    case "arrow": {
      const reach = tol + el.strokeWidth / 2;
      const curve = connectorCurve(el);
      if (curve) {
        const pts = curveSamples(curve, 20);
        for (let i = 1; i < pts.length; i++) {
          if (distToSegment(p, pts[i - 1], pts[i]) <= reach) return true;
        }
        return false;
      }
      return (
        distToSegment(p, { x: el.x, y: el.y }, { x: el.x + el.w, y: el.y + el.h }) <= reach
      );
    }
    case "pen": {
      const pts = el.points;
      if (pts.length === 1) {
        return Math.hypot(p.x - (el.x + pts[0][0]), p.y - (el.y + pts[0][1])) <= tol + el.strokeWidth;
      }
      for (let i = 1; i < pts.length; i++) {
        const a = { x: el.x + pts[i - 1][0], y: el.y + pts[i - 1][1] };
        const c = { x: el.x + pts[i][0], y: el.y + pts[i][1] };
        if (distToSegment(p, a, c) <= tol + el.strokeWidth / 2) return true;
      }
      return false;
    }
    case "text":
    case "note":
      return pointInBox(p, b, tol);
    // Shapes are grabbable anywhere inside them, filled or not. Picking an
    // unfilled shape by its outline alone is far too fiddly to drag.
    case "ellipse": {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const rx = Math.max(b.w / 2 + tol, 0.001);
      const ry = Math.max(b.h / 2 + tol, 0.001);
      return ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 <= 1;
    }
    case "diamond": {
      if (!pointInBox(p, b, tol)) return false;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const rx = Math.max(b.w / 2 + tol, 0.001);
      const ry = Math.max(b.h / 2 + tol, 0.001);
      return Math.abs(p.x - cx) / rx + Math.abs(p.y - cy) / ry <= 1;
    }
    case "rect":
      return pointInBox(p, b, tol);
  }
}

/** True when the element overlaps the marquee box at all. */
export function intersectsBox(el: Element, box: Box): boolean {
  return boxesIntersect(bounds(el), box);
}

export function handlePositions(b: Box): Record<Exclude<Handle, "start" | "end">, Point> {
  const { x, y, w, h } = b;
  return {
    nw: { x, y },
    n: { x: x + w / 2, y },
    ne: { x: x + w, y },
    e: { x: x + w, y: y + h / 2 },
    se: { x: x + w, y: y + h },
    s: { x: x + w / 2, y: y + h },
    sw: { x, y: y + h },
    w: { x, y: y + h / 2 },
  };
}

export function cursorForHandle(h: Handle): string {
  switch (h) {
    case "nw":
    case "se":
      return "nwse-resize";
    case "ne":
    case "sw":
      return "nesw-resize";
    case "n":
    case "s":
      return "ns-resize";
    case "e":
    case "w":
      return "ew-resize";
    default:
      return "move";
  }
}

/** Apply a handle drag to a box, returning the new (possibly inverted) box. */
export function resizeBox(b: Box, handle: Handle, p: Point, keepAspect: boolean): Box {
  let { x, y } = b;
  let x1 = b.x + b.w;
  let y1 = b.y + b.h;

  if (handle.includes("w")) x = p.x;
  if (handle.includes("e")) x1 = p.x;
  if (handle.includes("n")) y = p.y;
  if (handle.includes("s")) y1 = p.y;

  let box: Box = { x, y, w: x1 - x, h: y1 - y };

  if (keepAspect && b.w !== 0 && b.h !== 0 && handle.length === 2) {
    const ratio = Math.abs(b.h / b.w);
    const signW = Math.sign(box.w) || 1;
    const signH = Math.sign(box.h) || 1;
    const size = Math.max(Math.abs(box.w), Math.abs(box.h) / ratio);
    const nw = size * signW;
    const nh = size * ratio * signH;
    box = {
      x: handle.includes("w") ? x1 - nw : box.x,
      y: handle.includes("n") ? y1 - nh : box.y,
      w: nw,
      h: nh,
    };
  }
  return box;
}

export function translateElement(el: Element, dx: number, dy: number): Element {
  return { ...el, x: el.x + dx, y: el.y + dy };
}

/**
 * Map an element from one bounding box to another. Used for both single and
 * multi-element resizing, so every element type scales the same way.
 */
export function scaleElement(el: Element, from: Box, to: Box): Element {
  const sx = from.w === 0 ? 1 : to.w / from.w;
  const sy = from.h === 0 ? 1 : to.h / from.h;
  const mapX = (vx: number) => to.x + (vx - from.x) * sx;
  const mapY = (vy: number) => to.y + (vy - from.y) * sy;

  const next = { ...el } as Element;
  next.x = mapX(el.x);
  next.y = mapY(el.y);
  next.w = el.w * sx;
  next.h = el.h * sy;

  if (next.type === "pen") {
    next.points = next.points.map(([px, py]) => [px * sx, py * sy]);
  }
  if (next.type === "text" || next.type === "note") {
    const f = Math.min(Math.abs(sx), Math.abs(sy));
    if (next.type === "text") {
      next.fontSize = Math.max(6, next.fontSize * f);
    }
  }
  return next;
}

/**
 * Re-anchor a pen stroke so (x, y) is the top-left of its points and every
 * point is non-negative. Keeps the stroke where it is on screen.
 */
export function recomputePenBounds(el: PenElement): PenElement {
  if (el.points.length === 0) return el;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of el.points) {
    minX = Math.min(minX, px);
    minY = Math.min(minY, py);
    maxX = Math.max(maxX, px);
    maxY = Math.max(maxY, py);
  }
  return {
    ...el,
    x: el.x + minX,
    y: el.y + minY,
    w: maxX - minX,
    h: maxY - minY,
    points: el.points.map(([px, py]) => [px - minX, py - minY]) as [number, number][],
  };
}

/** Fix up negative width/height after a drag so later maths stays simple. */
export function normalizeElement(el: Element): Element {
  if (el.type === "line" || el.type === "arrow") return el;
  if (el.type === "pen") return recomputePenBounds(el);
  return { ...el, ...normalizeBox({ x: el.x, y: el.y, w: el.w, h: el.h }) };
}

export function clampZoom(z: number): number {
  return Math.min(5, Math.max(0.1, z));
}

/* ----------------------------- connectors ------------------------------ */

export const PORT_OFFSET = 16;
export const PORT_RADIUS = 4.5;
export const PORT_HIT = 9;
/** Gap left between a connector tip and the shape it points at. */
export const BIND_GAP = 4;

export const SIDES: Side[] = ["top", "right", "bottom", "left"];
export type { Side };

/** Anything with a box can be connected to — just not the connectors. */
export function canConnect(el: Element): boolean {
  return el.type !== "line" && el.type !== "arrow" && el.type !== "pen";
}

export function centerOf(b: Box): Point {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

export function anchorOn(b: Box, side: Side): Point {
  switch (side) {
    case "top":
      return { x: b.x + b.w / 2, y: b.y };
    case "right":
      return { x: b.x + b.w, y: b.y + b.h / 2 };
    case "bottom":
      return { x: b.x + b.w / 2, y: b.y + b.h };
    case "left":
      return { x: b.x, y: b.y + b.h / 2 };
  }
}

/** The edge facing `toward`, scaled by the box so wide boxes prefer sides. */
export function autoSide(b: Box, toward: Point): Side {
  const c = centerOf(b);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  const rx = Math.abs(dx) / Math.max(b.w, 1);
  const ry = Math.abs(dy) / Math.max(b.h, 1);
  if (rx >= ry) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "bottom" : "top";
}

export function bindPoint(b: Box, side: BindSide, toward: Point): Point {
  return anchorOn(b, side === "auto" ? autoSide(b, toward) : side);
}

/** Push a point outwards along a side's normal. */
export function offsetAlong(p: Point, side: Side, by: number): Point {
  switch (side) {
    case "top":
      return { x: p.x, y: p.y - by };
    case "bottom":
      return { x: p.x, y: p.y + by };
    case "left":
      return { x: p.x - by, y: p.y };
    case "right":
      return { x: p.x + by, y: p.y };
  }
}

/**
 * Picks the edges two boxes should be joined on.
 *
 * Side by side → straight across. Stacked → straight down. Diagonal → leave
 * sideways and arrive from above or below, which is the elbow shape that reads
 * best once the connector is drawn as a curve.
 */
export function autoSidePair(a: Box, b: Box): [Side, Side] {
  const overlapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) < 0;
  const overlapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h)) < 0;
  const toRight = b.x + b.w / 2 >= a.x + a.w / 2;
  const below = b.y + b.h / 2 >= a.y + a.h / 2;
  const horizontal: [Side, Side] = toRight ? ["right", "left"] : ["left", "right"];
  const vertical: [Side, Side] = below ? ["bottom", "top"] : ["top", "bottom"];

  if (overlapX && !overlapY) return vertical;
  if (overlapY && !overlapX) return horizontal;
  if (overlapX && overlapY) {
    // Overlapping or nested — fall back to the dominant centre offset.
    const dx = Math.abs(b.x + b.w / 2 - (a.x + a.w / 2)) / Math.max(a.w, 1);
    const dy = Math.abs(b.y + b.h / 2 - (a.y + a.h / 2)) / Math.max(a.h, 1);
    return dx >= dy ? horizontal : vertical;
  }
  return [horizontal[0], vertical[1]];
}

/* ------------------------------- curves -------------------------------- */

export interface Curve {
  p1: Point;
  c1: Point;
  c2: Point;
  p2: Point;
}

/**
 * A connector with resolved anchor sides is drawn as a cubic bezier whose
 * control points run along those sides' normals. When the two anchors face
 * each other the curve collapses to a straight line, so aligned shapes still
 * get a straight arrow with no special case.
 */
export function connectorCurve(el: LineElement): Curve | null {
  if (!el.startSide && !el.endSide) return null;
  const p1 = { x: el.x, y: el.y };
  const p2 = { x: el.x + el.w, y: el.y + el.h };
  const reach = Math.min(Math.max(Math.hypot(el.w, el.h) * 0.42, 22), 170);
  return {
    p1,
    c1: el.startSide ? offsetAlong(p1, el.startSide, reach) : p1,
    c2: el.endSide ? offsetAlong(p2, el.endSide, reach) : p2,
    p2,
  };
}

export function curvePointAt(c: Curve, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return {
    x: a * c.p1.x + b * c.c1.x + d * c.c2.x + e * c.p2.x,
    y: a * c.p1.y + b * c.c1.y + d * c.c2.y + e * c.p2.y,
  };
}

export function curveSamples(c: Curve, steps = 24): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) out.push(curvePointAt(c, i / steps));
  return out;
}

/** Direction the curve is travelling as it arrives at p2. */
export function curveEndAngle(c: Curve): number {
  let dx = c.p2.x - c.c2.x;
  let dy = c.p2.y - c.c2.y;
  if (Math.hypot(dx, dy) < 0.001) {
    dx = c.p2.x - c.p1.x;
    dy = c.p2.y - c.p1.y;
  }
  return Math.atan2(dy, dx);
}

/** Ports sit just outside the box, clear of the resize handles. */
export function portPositions(b: Box, offset = PORT_OFFSET): Record<Side, Point> {
  return {
    top: { x: b.x + b.w / 2, y: b.y - offset },
    right: { x: b.x + b.w + offset, y: b.y + b.h / 2 },
    bottom: { x: b.x + b.w / 2, y: b.y + b.h + offset },
    left: { x: b.x - offset, y: b.y + b.h / 2 },
  };
}

function remapBinding(
  binding: Binding | undefined,
  idMap: Map<string, string>,
): Binding | undefined {
  if (!binding) return undefined;
  const id = idMap.get(binding.id);
  // A binding to something outside the copied set is dropped, not left
  // pointing at the original element.
  return id ? { ...binding, id } : undefined;
}

/**
 * Copies elements with fresh ids, rewiring connector bindings to the copies.
 * Used by paste, duplicate and template insertion.
 */
export function cloneElements(els: Element[], dx = 0, dy = 0): Element[] {
  const idMap = new Map(els.map((el) => [el.id, uid()]));
  return els.map((el) => {
    const next = { ...el, id: idMap.get(el.id)!, x: el.x + dx, y: el.y + dy };
    if (next.type === "pen") {
      next.points = next.points.map((p) => [...p] as [number, number]);
    }
    if (next.type === "line" || next.type === "arrow") {
      next.startBinding = remapBinding(next.startBinding, idMap);
      next.endBinding = remapBinding(next.endBinding, idMap);
    }
    return next;
  });
}

function resolveSide(b: Box, side: BindSide, toward: Point): Side {
  return side === "auto" ? autoSide(b, toward) : side;
}

/**
 * Recomputes the geometry of every bound connector from the elements it links,
 * and drops bindings whose target is gone. Idempotent, so it is safe to run on
 * every scene change — that is what keeps arrows glued while shapes move.
 */
export function applyBindings(els: Element[]): Element[] {
  const byId = new Map(els.map((el) => [el.id, el]));
  let changed = false;

  const out = els.map((el) => {
    if (el.type !== "line" && el.type !== "arrow") return el;
    if (!el.startBinding && !el.endBinding) {
      // Fully detached: forget the anchor sides so it draws straight again.
      if (el.startSide || el.endSide) {
        changed = true;
        return { ...el, startSide: undefined, endSide: undefined };
      }
      return el;
    }

    const a = el.startBinding ? byId.get(el.startBinding.id) : undefined;
    const b = el.endBinding ? byId.get(el.endBinding.id) : undefined;

    // A binding whose element was deleted is simply forgotten.
    const startBinding = el.startBinding && a ? el.startBinding : undefined;
    const endBinding = el.endBinding && b ? el.endBinding : undefined;

    let p1: Point = { x: el.x, y: el.y };
    let p2: Point = { x: el.x + el.w, y: el.y + el.h };
    const boxA = a && startBinding ? bounds(a) : null;
    const boxB = b && endBinding ? bounds(b) : null;

    let sideA: Side | undefined;
    let sideB: Side | undefined;

    if (boxA && boxB) {
      const pair = autoSidePair(boxA, boxB);
      sideA = startBinding!.side === "auto" ? pair[0] : startBinding!.side;
      sideB = endBinding!.side === "auto" ? pair[1] : endBinding!.side;
    } else if (boxA) {
      sideA = resolveSide(boxA, startBinding!.side, p2);
    } else if (boxB) {
      sideB = resolveSide(boxB, endBinding!.side, p1);
    }

    if (boxA && sideA) p1 = offsetAlong(anchorOn(boxA, sideA), sideA, BIND_GAP);
    if (boxB && sideB) p2 = offsetAlong(anchorOn(boxB, sideB), sideB, BIND_GAP);

    const next = {
      ...el,
      startBinding,
      endBinding,
      startSide: sideA,
      endSide: sideB,
      x: p1.x,
      y: p1.y,
      w: p2.x - p1.x,
      h: p2.y - p1.y,
    };
    if (
      next.x !== el.x ||
      next.y !== el.y ||
      next.w !== el.w ||
      next.h !== el.h ||
      next.startBinding !== el.startBinding ||
      next.endBinding !== el.endBinding ||
      next.startSide !== el.startSide ||
      next.endSide !== el.endSide
    ) {
      changed = true;
      return next;
    }
    return el;
  });

  return changed ? out : els;
}
