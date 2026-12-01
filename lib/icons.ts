/**
 * Line glyphs for the common pieces of a system diagram, drawn straight onto
 * the canvas so a node is still one ordinary shape — no images, no extra
 * element type, and they survive save, export and import untouched.
 *
 * Every glyph is drawn in a 24 x 24 box; `drawIcon` scales it to the node.
 */

export type NodeIcon =
  | "user"
  | "users"
  | "mobile"
  | "browser"
  | "server"
  | "servers"
  | "balancer"
  | "database"
  | "cache"
  | "bucket"
  | "globe"
  | "cloud"
  | "queue"
  | "mail"
  | "worker"
  | "chip"
  | "gateway"
  | "shield"
  | "lock"
  | "key"
  | "dashboard"
  | "chart"
  | "clock"
  | "alert"
  | "search"
  | "file";

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

function line(c: Ctx, x1: number, y1: number, x2: number, y2: number) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function circle(c: Ctx, x: number, y: number, r: number, fill = false) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) c.fill();
  else c.stroke();
}

function rect(c: Ctx, x: number, y: number, w: number, h: number, r = 2) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
  c.stroke();
}

function poly(c: Ctx, points: number[][], close = true, fill = false) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
  if (fill) c.fill();
  else c.stroke();
}

/** A head-and-shoulders person, used for every human-shaped node. */
function person(c: Ctx, cx: number, cy: number, s: number) {
  circle(c, cx, cy - 3.4 * s, 2.9 * s);
  c.beginPath();
  c.arc(cx, cy + 6.2 * s, 5.6 * s, Math.PI * 1.18, Math.PI * 1.82);
  c.stroke();
}

function cylinder(c: Ctx, top = 5.5, bottom = 18.5, rx = 7.5, ry = 2.8) {
  c.beginPath();
  c.ellipse(12, top, rx, ry, 0, 0, TAU);
  c.stroke();
  c.beginPath();
  c.moveTo(12 - rx, top);
  c.lineTo(12 - rx, bottom);
  c.ellipse(12, bottom, rx, ry, 0, Math.PI, 0, true);
  c.lineTo(12 + rx, top);
  c.stroke();
}

function arrowRight(c: Ctx, x1: number, y: number, x2: number) {
  line(c, x1, y, x2, y);
  poly(c, [[x2 - 3, y - 2.6], [x2, y], [x2 - 3, y + 2.6]], false);
}

const GLYPHS: Record<NodeIcon, (c: Ctx) => void> = {
  user: (c) => person(c, 12, 11, 1.25),

  users: (c) => {
    person(c, 9, 11, 1.05);
    person(c, 17.5, 10, 0.8);
  },

  mobile: (c) => {
    rect(c, 7.5, 2.5, 9, 19, 2.6);
    line(c, 10.2, 19, 13.8, 19);
  },

  browser: (c) => {
    rect(c, 2.5, 4, 19, 16, 2.4);
    line(c, 2.5, 9, 21.5, 9);
    circle(c, 5.6, 6.5, 0.85, true);
    circle(c, 8.4, 6.5, 0.85, true);
    circle(c, 11.2, 6.5, 0.85, true);
  },

  server: (c) => {
    rect(c, 4, 3.5, 16, 7.5, 1.8);
    rect(c, 4, 13, 16, 7.5, 1.8);
    circle(c, 7.4, 7.25, 1, true);
    circle(c, 7.4, 16.75, 1, true);
    line(c, 10.5, 7.25, 16.5, 7.25);
    line(c, 10.5, 16.75, 16.5, 16.75);
  },

  servers: (c) => {
    rect(c, 2.5, 4, 14, 6, 1.6);
    rect(c, 2.5, 13, 14, 6, 1.6);
    circle(c, 5.4, 7, 0.85, true);
    circle(c, 5.4, 16, 0.85, true);
    rect(c, 18, 7, 3.5, 9, 1.2);
  },

  balancer: (c) => {
    poly(c, [
      [6.5, 6],
      [10.5, 8.6],
      [10.5, 15.4],
      [6.5, 18],
      [2.5, 15.4],
      [2.5, 8.6],
    ]);
    rect(c, 17, 2.5, 5, 4.5, 1);
    rect(c, 17, 9.75, 5, 4.5, 1);
    rect(c, 17, 17, 5, 4.5, 1);
    line(c, 11, 12, 14, 12);
    line(c, 14, 4.75, 14, 19.25);
    line(c, 14, 4.75, 17, 4.75);
    line(c, 14, 12, 17, 12);
    line(c, 14, 19.25, 17, 19.25);
  },

  database: (c) => {
    cylinder(c);
    c.beginPath();
    c.ellipse(12, 12, 7.5, 2.8, 0, 0, Math.PI);
    c.stroke();
  },

  cache: (c) => {
    cylinder(c, 6, 18.5, 7.2, 2.6);
    poly(
      c,
      [
        [13.4, 8.4],
        [9.6, 13.6],
        [11.9, 13.6],
        [10.9, 17.6],
        [14.6, 12.2],
        [12.3, 12.2],
      ],
      true,
      true,
    );
  },

  bucket: (c) => {
    c.beginPath();
    c.ellipse(12, 6, 8, 2.6, 0, 0, TAU);
    c.stroke();
    c.beginPath();
    c.moveTo(4, 6);
    c.lineTo(6.6, 18.4);
    c.quadraticCurveTo(12, 21.2, 17.4, 18.4);
    c.lineTo(20, 6);
    c.stroke();
  },

  globe: (c) => {
    circle(c, 12, 12, 8.8);
    c.beginPath();
    c.ellipse(12, 12, 3.6, 8.8, 0, 0, TAU);
    c.stroke();
    line(c, 3.4, 12, 20.6, 12);
    c.beginPath();
    c.ellipse(12, 12, 8.8, 4.2, 0, 0, TAU);
    c.stroke();
  },

  cloud: (c) => {
    c.beginPath();
    c.moveTo(7, 18.5);
    c.arc(8.4, 13.6, 4.4, Math.PI * 0.62, Math.PI * 1.5);
    c.arc(13.6, 10.4, 4.6, Math.PI * 1.28, Math.PI * 1.86);
    c.arc(17.2, 14.6, 3.9, Math.PI * 1.6, Math.PI * 0.38);
    c.closePath();
    c.stroke();
  },

  queue: (c) => {
    rect(c, 2.5, 7.5, 14.5, 9, 1.6);
    line(c, 7.3, 7.5, 7.3, 16.5);
    line(c, 12.2, 7.5, 12.2, 16.5);
    arrowRight(c, 18, 12, 22);
  },

  mail: (c) => {
    rect(c, 2.5, 5.5, 19, 13, 2.2);
    poly(c, [[2.5, 7], [12, 13.4], [21.5, 7]], false);
  },

  worker: (c) => {
    circle(c, 12, 12, 3.2);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      line(
        c,
        12 + Math.cos(a) * 5.4,
        12 + Math.sin(a) * 5.4,
        12 + Math.cos(a) * 8.6,
        12 + Math.sin(a) * 8.6,
      );
    }
  },

  chip: (c) => {
    rect(c, 6, 6, 12, 12, 2);
    rect(c, 9.6, 9.6, 4.8, 4.8, 1);
    [9, 12, 15].forEach((p) => {
      line(c, p, 2.6, p, 6);
      line(c, p, 18, p, 21.4);
      line(c, 2.6, p, 6, p);
      line(c, 18, p, 21.4, p);
    });
  },

  gateway: (c) => {
    rect(c, 2.5, 4, 4.5, 16, 1.4);
    rect(c, 17, 4, 4.5, 16, 1.4);
    arrowRight(c, 8.5, 12, 16);
  },

  shield: (c) => {
    c.beginPath();
    c.moveTo(12, 2.6);
    c.lineTo(20, 5.8);
    c.lineTo(20, 12.4);
    c.quadraticCurveTo(20, 18.4, 12, 21.4);
    c.quadraticCurveTo(4, 18.4, 4, 12.4);
    c.lineTo(4, 5.8);
    c.closePath();
    c.stroke();
  },

  lock: (c) => {
    rect(c, 4.5, 10, 15, 11, 2.4);
    c.beginPath();
    c.arc(12, 10, 4.4, Math.PI, 0);
    c.stroke();
    circle(c, 12, 15.4, 1.4, true);
  },

  key: (c) => {
    circle(c, 8.2, 8.6, 4.2);
    line(c, 11.2, 11.6, 20, 20.4);
    line(c, 17.4, 20.4, 15.4, 18.4);
    line(c, 20, 17.6, 18, 15.6);
  },

  dashboard: (c) => {
    rect(c, 2.5, 3.5, 19, 17, 2.2);
    line(c, 2.5, 8, 21.5, 8);
    rect(c, 5.5, 11, 6.5, 6.5, 1.2);
    line(c, 15, 16.8, 15, 12.4);
    line(c, 17.5, 16.8, 17.5, 10.6);
    line(c, 15, 16.8, 18.8, 16.8);
  },

  chart: (c) => {
    poly(c, [[3.2, 3], [3.2, 20.8], [21, 20.8]], false);
    poly(c, [[5.8, 16.8], [10, 11.4], [13.6, 14.6], [20, 6]], false);
  },

  clock: (c) => {
    circle(c, 12, 12, 8.8);
    line(c, 12, 6.6, 12, 12);
    line(c, 12, 12, 16, 14.2);
  },

  alert: (c) => {
    c.beginPath();
    c.moveTo(5.4, 17);
    c.lineTo(6.8, 14.6);
    c.lineTo(6.8, 10.6);
    c.quadraticCurveTo(6.8, 4.6, 12, 4.6);
    c.quadraticCurveTo(17.2, 4.6, 17.2, 10.6);
    c.lineTo(17.2, 14.6);
    c.lineTo(18.6, 17);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.arc(12, 17.6, 2.4, 0, Math.PI);
    c.stroke();
    line(c, 12, 2.4, 12, 4.6);
  },

  search: (c) => {
    circle(c, 10.4, 10.4, 6.6);
    line(c, 15.2, 15.2, 21, 21);
  },

  file: (c) => {
    poly(c, [
      [5, 2.6],
      [14, 2.6],
      [19, 7.6],
      [19, 21.4],
      [5, 21.4],
    ]);
    poly(c, [[14, 2.6], [14, 7.6], [19, 7.6]], false);
    line(c, 8, 13, 16, 13);
    line(c, 8, 16.6, 16, 16.6);
  },
};

export const ICON_NAMES = Object.keys(GLYPHS) as NodeIcon[];

export function isNodeIcon(value: unknown): value is NodeIcon {
  return typeof value === "string" && value in GLYPHS;
}

/**
 * Draws `icon` with its top-left at (x, y), `size` wide and tall. Stroke width
 * is corrected for the scale so a big node doesn't get a fat glyph.
 */
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  icon: NodeIcon,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  const glyph = GLYPHS[icon];
  if (!glyph) return;
  const scale = size / 24;
  ctx.save();
  ctx.setLineDash([]);
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.7 / scale;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  glyph(ctx);
  ctx.restore();
}
