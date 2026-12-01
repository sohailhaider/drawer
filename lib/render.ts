import {
  PORT_RADIUS,
  SIDES,
  bounds,
  boundsOfMany,
  connectorCurve,
  curveEndAngle,
  expandBox,
  handlePositions,
  portPositions,
  worldToScreen,
} from "./geometry";
import type {
  Align,
  Box,
  Camera,
  Element,
  LineElement,
  NoteElement,
  Point,
  ShapeElement,
} from "./types";
import type { Guide } from "./snap";
import { drawIcon, isNodeIcon } from "./icons";

export const FONT_FAMILY =
  '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const NOTE_PADDING = 14;
export const HANDLE_PX = 9;
export const SHAPE_PADDING = 12;
export const DEFAULT_LABEL_SIZE = 14;
/** Shape labels always use ink, so they stay readable on any stroke colour. */
export const LABEL_INK = "#1f2328";

export function fontFor(size: number, bold?: boolean): string {
  return `${bold ? "600 " : ""}${size}px ${FONT_FAMILY}`;
}

export function isLabelled(el: Element): el is ShapeElement {
  return el.type === "rect" || el.type === "ellipse" || el.type === "diamond";
}

export interface Theme {
  bg: string;
  dot: string;
  accent: string;
  accentSoft: string;
}

export const THEME: Theme = {
  bg: "#f7f7f5",
  dot: "#d2d2cc",
  accent: "#2f6fed",
  accentSoft: "rgba(47, 111, 237, 0.12)",
};

function dashArray(el: Element): number[] {
  const w = Math.max(el.strokeWidth, 1);
  if (el.dash === "dashed") return [w * 3.2, w * 2.6];
  if (el.dash === "dotted") return [w * 0.1, w * 2.2];
  return [];
}

function path(ctx: CanvasRenderingContext2D, el: Element) {
  const b = bounds(el);
  switch (el.type) {
    case "rect":
    case "note": {
      const r = Math.min(el.type === "note" ? 10 : 6, b.w / 2, b.h / 2);
      roundRectPath(ctx, b.x, b.y, b.w, b.h, Math.max(r, 0));
      break;
    }
    case "ellipse":
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      break;
    case "diamond": {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      ctx.beginPath();
      ctx.moveTo(cx, b.y);
      ctx.lineTo(b.x + b.w, cy);
      ctx.lineTo(cx, b.y + b.h);
      ctx.lineTo(b.x, cy);
      ctx.closePath();
      break;
    }
    case "line":
    case "arrow": {
      ctx.beginPath();
      const curve = connectorCurve(el);
      if (curve) {
        ctx.moveTo(curve.p1.x, curve.p1.y);
        ctx.bezierCurveTo(
          curve.c1.x,
          curve.c1.y,
          curve.c2.x,
          curve.c2.y,
          curve.p2.x,
          curve.p2.y,
        );
      } else {
        ctx.moveTo(el.x, el.y);
        ctx.lineTo(el.x + el.w, el.y + el.h);
      }
      break;
    }
    case "pen":
      penPath(ctx, el.points, el.x, el.y);
      break;
    default:
      ctx.beginPath();
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function penPath(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  ox: number,
  oy: number,
) {
  ctx.beginPath();
  if (points.length === 0) return;
  if (points.length < 3) {
    ctx.moveTo(ox + points[0][0], oy + points[0][1]);
    const last = points[points.length - 1];
    ctx.lineTo(ox + last[0], oy + last[1]);
    return;
  }
  ctx.moveTo(ox + points[0][0], oy + points[0][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    ctx.quadraticCurveTo(ox + cx, oy + cy, ox + (cx + nx) / 2, oy + (cy + ny) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(ox + last[0], oy + last[1]);
}

export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (paragraph === "") {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
      } else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

/**
 * A note's wrapped lines, measured paragraph by paragraph so the first one can
 * be a bold heading. Shared by the renderer and the auto-grow on edit, so the
 * two always agree on how tall the sticky needs to be.
 */
export function noteLines(
  ctx: CanvasRenderingContext2D,
  el: NoteElement,
  text = el.text,
): { line: string; bold: boolean }[] {
  const maxWidth = Math.max(el.w - NOTE_PADDING * 2, 10);
  const out: { line: string; bold: boolean }[] = [];
  ctx.save();
  text.split("\n").forEach((paragraph, i) => {
    const bold = el.bold === true || (el.titleBold === true && i === 0);
    ctx.font = fontFor(el.fontSize, bold);
    const lines = paragraph === "" ? [""] : wrapText(ctx, paragraph, maxWidth);
    for (const line of lines) out.push({ line, bold });
  });
  ctx.restore();
  return out;
}

export interface LabelLayout {
  lines: string[];
  lineHeight: number;
  fontSize: number;
  align: Align;
  padX: number;
  padY: number;
  /** Top of the first line, in world coordinates. */
  top: number;
  height: number;
  box: Box;
}

/**
 * Where a node's glyph sits: centred across the top, scaled to the box, and
 * never so large that the label has nowhere to go.
 */
export function shapeIconLayout(
  el: ShapeElement,
): { size: number; x: number; y: number } | null {
  if (!el.icon || !isNodeIcon(el.icon)) return null;
  const b = bounds(el);
  const size = Math.max(12, Math.min(26, Math.min(b.w * 0.5, b.h * 0.4)));
  return {
    size,
    x: b.x + (b.w - size) / 2,
    y: b.y + Math.max(5, Math.min(b.h * 0.12, 12)),
  };
}

/** Shared by the canvas renderer and the HTML editing overlay, so both agree. */
export function shapeLabelLayout(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
  text = el.label ?? "",
): LabelLayout {
  const box = bounds(el);
  const fontSize = el.labelSize ?? DEFAULT_LABEL_SIZE;
  const align: Align = el.align ?? "center";
  const padX =
    el.type === "ellipse"
      ? Math.max(box.w * 0.15, SHAPE_PADDING)
      : el.type === "diamond"
        ? Math.max(box.w * 0.22, SHAPE_PADDING)
        : SHAPE_PADDING;
  const padY = el.type === "rect" ? SHAPE_PADDING : Math.max(box.h * 0.12, 8);

  ctx.save();
  ctx.font = fontFor(fontSize, el.bold);
  const lines = wrapText(ctx, text, Math.max(box.w - padX * 2, 12));
  ctx.restore();

  const lineHeight = fontSize * 1.3;
  const height = lines.length * lineHeight;
  // With a glyph, the label is centred in whatever is left below it; without
  // one this is the plain "centre in the box" rule.
  const icon = shapeIconLayout(el);
  const ceiling = icon ? icon.y + icon.size + 5 : box.y;
  const free = box.y + box.h - ceiling;
  const top =
    align === "left"
      ? ceiling + (icon ? 0 : padY)
      : ceiling + Math.max((free - height) / 2, icon ? 1 : padY);
  return { lines, lineHeight, fontSize, align, padX, padY, top, height, box };
}

function drawShapeLabel(ctx: CanvasRenderingContext2D, el: ShapeElement) {
  const l = shapeLabelLayout(ctx, el);
  ctx.save();
  ctx.setLineDash([]);
  ctx.font = fontFor(l.fontSize, el.bold);
  ctx.fillStyle = el.labelColor ?? LABEL_INK;
  ctx.textBaseline = "top";
  ctx.textAlign = l.align;
  const x =
    l.align === "left"
      ? l.box.x + l.padX
      : l.align === "right"
        ? l.box.x + l.box.w - l.padX
        : l.box.x + l.box.w / 2;
  l.lines.forEach((line, i) => {
    ctx.fillText(line, x, l.top + i * l.lineHeight);
  });
  ctx.restore();
}

function drawArrowHead(ctx: CanvasRenderingContext2D, el: LineElement) {
  const len = Math.hypot(el.w, el.h);
  if (len < 1) return;
  const size = Math.min(7 + el.strokeWidth * 2.2, len * 0.5);
  const curve = connectorCurve(el);
  // On a curve the head has to follow the tangent, not the chord.
  const angle = curve ? curveEndAngle(curve) : Math.atan2(el.h, el.w);
  const tip = { x: el.x + el.w, y: el.y + el.h };
  const spread = 0.42;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(tip.x - size * Math.cos(angle - spread), tip.y - size * Math.sin(angle - spread));
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(tip.x - size * Math.cos(angle + spread), tip.y - size * Math.sin(angle + spread));
  ctx.stroke();
}

export function drawElement(ctx: CanvasRenderingContext2D, el: Element) {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.lineWidth = el.strokeWidth;
  ctx.strokeStyle = el.stroke;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(dashArray(el));

  if (el.type === "note") {
    const b = bounds(el);
    ctx.save();
    ctx.setLineDash([]);
    ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    path(ctx, el);
    ctx.fillStyle = el.fill === "transparent" ? "#ffe9a3" : el.fill;
    ctx.fill();
    ctx.restore();

    ctx.textBaseline = "top";
    ctx.fillStyle = el.stroke;
    const align: Align = el.align ?? "left";
    ctx.textAlign = align;
    const tx =
      align === "left"
        ? b.x + NOTE_PADDING
        : align === "right"
          ? b.x + b.w - NOTE_PADDING
          : b.x + b.w / 2;
    const lh = el.fontSize * 1.35;
    noteLines(ctx, el).forEach(({ line, bold }, i) => {
      ctx.font = fontFor(el.fontSize, bold);
      ctx.fillText(line, tx, b.y + NOTE_PADDING + i * lh);
    });
    ctx.restore();
    return;
  }

  if (el.type === "text") {
    ctx.font = `${el.fontSize}px ${FONT_FAMILY}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = el.stroke;
    ctx.setLineDash([]);
    const lh = el.fontSize * 1.3;
    el.text.split("\n").forEach((line, i) => {
      ctx.fillText(line, el.x, el.y + i * lh);
    });
    ctx.restore();
    return;
  }

  path(ctx, el);
  if (el.fill !== "transparent" && el.type !== "line" && el.type !== "arrow" && el.type !== "pen") {
    ctx.fillStyle = el.fill;
    ctx.fill();
  }
  if (el.strokeWidth > 0) ctx.stroke();
  if (el.type === "arrow") drawArrowHead(ctx, el);
  if (isLabelled(el)) {
    const icon = shapeIconLayout(el);
    if (icon && el.icon) drawIcon(ctx, el.icon, icon.x, icon.y, icon.size, el.stroke);
  }
  if (isLabelled(el) && el.label && el.label.trim()) drawShapeLabel(ctx, el);
  ctx.restore();
}

export function measureTextBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  bold?: boolean,
): { w: number; h: number } {
  ctx.save();
  ctx.font = fontFor(fontSize, bold);
  const lines = text.split("\n");
  let w = 0;
  for (const line of lines) w = Math.max(w, ctx.measureText(line || " ").width);
  ctx.restore();
  return { w: Math.max(w, fontSize * 0.6), h: lines.length * fontSize * 1.3 };
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  width: number,
  height: number,
) {
  let step = 24;
  while (step * cam.zoom < 14) step *= 2;
  while (step * cam.zoom > 90) step /= 2;

  const startX = Math.floor(cam.x / step) * step;
  const startY = Math.floor(cam.y / step) * step;
  const endX = cam.x + width / cam.zoom;
  const endY = cam.y + height / cam.zoom;

  ctx.fillStyle = THEME.dot;
  const r = Math.min(1.4, Math.max(0.7, 1.1 / cam.zoom));
  for (let x = startX; x <= endX; x += step) {
    for (let y = startY; y <= endY; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSelectionChrome(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  selected: Element[],
) {
  if (selected.length === 0) return;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = THEME.accent;

  if (selected.length > 1) {
    ctx.setLineDash([4, 3]);
    for (const el of selected) {
      const b = bounds(el);
      const tl = worldToScreen({ x: b.x, y: b.y }, cam);
      ctx.strokeRect(tl.x, tl.y, b.w * cam.zoom, b.h * cam.zoom);
    }
    ctx.setLineDash([]);
  }

  const box = boundsOfMany(selected)!;
  const tl = worldToScreen({ x: box.x, y: box.y }, cam);
  const sw = box.w * cam.zoom;
  const sh = box.h * cam.zoom;
  ctx.strokeRect(tl.x, tl.y, sw, sh);

  const single = selected.length === 1 ? selected[0] : null;
  if (single && (single.type === "line" || single.type === "arrow")) {
    for (const p of [
      { x: single.x, y: single.y },
      { x: single.x + single.w, y: single.y + single.h },
    ]) {
      const s = worldToScreen(p, cam);
      ctx.beginPath();
      ctx.arc(s.x, s.y, HANDLE_PX / 2 + 1, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const handles = handlePositions({ x: tl.x, y: tl.y, w: sw, h: sh });
  ctx.fillStyle = "#fff";
  for (const key of Object.keys(handles) as (keyof typeof handles)[]) {
    const p = handles[key];
    if ((sw < 24 || sh < 24) && key.length === 1) continue;
    ctx.beginPath();
    ctx.rect(p.x - HANDLE_PX / 2, p.y - HANDLE_PX / 2, HANDLE_PX, HANDLE_PX);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPorts(ctx: CanvasRenderingContext2D, cam: Camera, box: Box) {
  const tl = worldToScreen({ x: box.x, y: box.y }, cam);
  const screenBox: Box = {
    x: tl.x,
    y: tl.y,
    w: box.w * cam.zoom,
    h: box.h * cam.zoom,
  };
  ctx.save();
  for (const side of SIDES) {
    const p = portPositions(screenBox)[side];
    ctx.beginPath();
    ctx.arc(p.x, p.y, PORT_RADIUS + 2, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y, PORT_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = THEME.accent;
    ctx.fill();
  }
  ctx.restore();
}

function drawGuides(ctx: CanvasRenderingContext2D, cam: Camera, guides: Guide[]) {
  ctx.save();
  ctx.strokeStyle = THEME.accent;
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 4]);
  for (const g of guides) {
    const a =
      g.axis === "x"
        ? worldToScreen({ x: g.at, y: g.from }, cam)
        : worldToScreen({ x: g.from, y: g.at }, cam);
    const b =
      g.axis === "x"
        ? worldToScreen({ x: g.at, y: g.to }, cam)
        : worldToScreen({ x: g.to, y: g.at }, cam);
    ctx.beginPath();
    // Half-pixel offset keeps a 1px line crisp.
    ctx.moveTo(Math.round(a.x) + 0.5, Math.round(a.y) + 0.5);
    ctx.lineTo(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHighlight(ctx: CanvasRenderingContext2D, cam: Camera, box: Box) {
  const tl = worldToScreen({ x: box.x, y: box.y }, cam);
  const pad = 4;
  ctx.save();
  ctx.strokeStyle = THEME.accent;
  ctx.fillStyle = THEME.accentSoft;
  ctx.lineWidth = 2;
  roundRectPath(
    ctx,
    tl.x - pad,
    tl.y - pad,
    box.w * cam.zoom + pad * 2,
    box.h * cam.zoom + pad * 2,
    8,
  );
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export type BadgeTone = "ok" | "warn" | "hot" | "over" | "down" | "idle";

export interface SimBadge {
  text: string;
  tone: BadgeTone;
}

const BADGE_COLORS: Record<BadgeTone, string> = {
  ok: "#13883f",
  warn: "#b08000",
  hot: "#e07000",
  over: "#e5484d",
  down: "#1f2328",
  idle: "#8a8f98",
};

/**
 * A pill above each node with what the model made of it. Drawn in screen space
 * so it stays readable at any zoom, and only by the board — an exported PNG
 * carries the diagram, not the read-out.
 */
function drawSimBadges(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  elements: Element[],
  sim: Map<string, SimBadge>,
) {
  ctx.save();
  ctx.font = fontFor(11, true);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (const el of elements) {
    const badge = sim.get(el.id);
    if (!badge) continue;
    const b = bounds(el);
    const tl = worldToScreen({ x: b.x, y: b.y }, cam);
    const w = b.w * cam.zoom;
    if (badge.tone === "down") {
      ctx.fillStyle = "rgba(247, 247, 245, 0.66)";
      ctx.fillRect(tl.x, tl.y, w, b.h * cam.zoom);
    }
    const padX = 7;
    const textW = ctx.measureText(badge.text).width;
    const pillW = textW + padX * 2;
    const pillH = 18;
    const x = tl.x + w / 2 - pillW / 2;
    const y = tl.y - pillH - 6;
    ctx.fillStyle = BADGE_COLORS[badge.tone];
    roundRectPath(ctx, x, y, pillW, pillH, 9);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(badge.text, x + pillW / 2, y + pillH / 2 + 0.5);
  }
  ctx.restore();
}

export interface SceneOptions {
  elements: Element[];
  camera: Camera;
  selectedIds: Set<string>;
  draft: Element | null;
  marquee: Box | null;
  width: number;
  height: number;
  dpr: number;
  showGrid: boolean;
  /** Elements being edited in an HTML overlay instead. */
  hideIds?: Set<string>;
  /** Shapes whose label is being edited — draw the shape, not the label. */
  hideLabelIds?: Set<string>;
  /** Simulation read-outs, drawn over the nodes they belong to. */
  sim?: Map<string, SimBadge> | null;
  /** Box of the element currently offering connection ports. */
  ports?: Box | null;
  /** Box of the element a connector would snap to on release. */
  highlight?: Box | null;
  /** Alignment guides for the drag in progress. */
  guides?: Guide[];
}

export function drawScene(ctx: CanvasRenderingContext2D, o: SceneOptions) {
  const { camera: cam } = o;
  ctx.save();
  ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  ctx.fillStyle = THEME.bg;
  ctx.fillRect(0, 0, o.width, o.height);

  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  if (o.showGrid) drawGrid(ctx, cam, o.width, o.height);
  for (const el of o.elements) {
    if (o.hideIds?.has(el.id)) continue;
    if (o.hideLabelIds?.has(el.id) && isLabelled(el)) {
      drawElement(ctx, { ...el, label: "" });
      continue;
    }
    drawElement(ctx, el);
  }
  if (o.draft) drawElement(ctx, o.draft);
  ctx.restore();

  if (o.sim && o.sim.size > 0) drawSimBadges(ctx, cam, o.elements, o.sim);

  if (o.highlight) drawHighlight(ctx, cam, o.highlight);

  const selected = o.elements.filter((el) => o.selectedIds.has(el.id));
  drawSelectionChrome(ctx, cam, selected);
  if (o.guides && o.guides.length > 0) drawGuides(ctx, cam, o.guides);
  if (o.ports) drawPorts(ctx, cam, o.ports);

  if (o.marquee) {
    const b = o.marquee;
    const tl = worldToScreen({ x: b.x, y: b.y }, cam);
    ctx.save();
    ctx.fillStyle = THEME.accentSoft;
    ctx.strokeStyle = THEME.accent;
    ctx.lineWidth = 1;
    ctx.fillRect(tl.x, tl.y, b.w * cam.zoom, b.h * cam.zoom);
    ctx.strokeRect(tl.x, tl.y, b.w * cam.zoom, b.h * cam.zoom);
    ctx.restore();
  }

  ctx.restore();
}

/** Renders the elements to a fresh canvas at `scale`, cropped to content. */
export function renderToCanvas(
  elements: Element[],
  scale = 2,
  padding = 32,
  background: string | null = "#ffffff",
): HTMLCanvasElement {
  const box = boundsOfMany(elements) ?? { x: 0, y: 0, w: 400, h: 300 };
  const b = expandBox(box, padding);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(b.w * scale));
  canvas.height = Math.max(1, Math.ceil(b.h * scale));
  const ctx = canvas.getContext("2d")!;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.scale(scale, scale);
  ctx.translate(-b.x, -b.y);
  for (const el of elements) drawElement(ctx, el);
  return canvas;
}
