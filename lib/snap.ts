import { bounds } from "./geometry";
import type { Box, Element } from "./types";

export interface Guide {
  axis: "x" | "y";
  /** World coordinate of the line. */
  at: number;
  /** Extent of the line along the other axis. */
  from: number;
  to: number;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guide[];
}

export const SNAP_THRESHOLD = 6;
const OVERHANG = 16;
/** How close counts as "already aligned" once the snap has been applied. */
const EPSILON = 0.5;

const edgesX = (b: Box) => [b.x, b.x + b.w / 2, b.x + b.w];
const edgesY = (b: Box) => [b.y, b.y + b.h / 2, b.y + b.h];

function bestDelta(self: number[], others: number[][], threshold: number): number {
  let best = 0;
  let bestAbs = Infinity;
  for (const other of others) {
    for (const s of self) {
      for (const t of other) {
        const delta = t - s;
        const abs = Math.abs(delta);
        if (abs <= threshold && abs < bestAbs) {
          bestAbs = abs;
          best = delta;
        }
      }
    }
  }
  return bestAbs === Infinity ? 0 : best;
}

/**
 * Every line the snapped box now shares with another box — so two boxes of the
 * same height that line up show both a top and a bottom guide, not just one.
 */
function guidesFor(axis: "x" | "y", box: Box, boxes: Box[]): Guide[] {
  const self = axis === "x" ? edgesX(box) : edgesY(box);
  const lines = new Map<number, Box[]>();

  for (const other of boxes) {
    const values = axis === "x" ? edgesX(other) : edgesY(other);
    for (const s of self) {
      for (const t of values) {
        if (Math.abs(s - t) > EPSILON) continue;
        const key = Math.round(t * 100) / 100;
        const list = lines.get(key);
        if (list) {
          if (!list.includes(other)) list.push(other);
        } else {
          lines.set(key, [other]);
        }
      }
    }
  }

  return [...lines.entries()].map(([at, involved]) => {
    const all = [box, ...involved];
    const lows = all.map((b) => (axis === "x" ? b.y : b.x));
    const highs = all.map((b) => (axis === "x" ? b.y + b.h : b.x + b.w));
    return {
      axis,
      at,
      from: Math.min(...lows) - OVERHANG,
      to: Math.max(...highs) + OVERHANG,
    };
  });
}

/**
 * Nudges a dragged box onto nearby edges and centres, and reports the guide
 * lines to draw. `threshold` is in world units, so the pull stays a constant
 * number of screen pixels at any zoom.
 */
export function snapMove(
  box: Box,
  others: Element[],
  threshold = SNAP_THRESHOLD,
): SnapResult {
  if (others.length === 0) return { dx: 0, dy: 0, guides: [] };
  const boxes = others.map(bounds);

  const dx = bestDelta(edgesX(box), boxes.map(edgesX), threshold);
  const dy = bestDelta(edgesY(box), boxes.map(edgesY), threshold);
  const snapped: Box = { ...box, x: box.x + dx, y: box.y + dy };

  return {
    dx,
    dy,
    guides: [
      ...guidesFor("x", snapped, boxes),
      ...guidesFor("y", snapped, boxes),
    ],
  };
}
