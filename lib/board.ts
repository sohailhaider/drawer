import { uid } from "./geometry";
import type { BoardDoc, Element, ElementType, Style, Tool } from "./types";

export const STORAGE_KEY = "drawer.board.v1";

export const STROKE_COLORS = [
  "#1f2328",
  "#2f6fed",
  "#e5484d",
  "#13883f",
  "#f0a000",
  "#8e4ec6",
];

export const FILL_COLORS = [
  "transparent",
  "#ffffff",
  "#dbe8ff",
  "#ffe0e0",
  "#d8f3e0",
  "#fff2cc",
  "#ece0ff",
];

export const NOTE_COLORS = ["#ffe9a3", "#ffd0cf", "#cfe8ff", "#d3f2dd", "#e8dcff", "#f1f1ee"];

export const STROKE_WIDTHS = [1, 2, 4];
export const FONT_SIZES = [14, 20, 28, 40];

export const DEFAULT_STYLE: Style = {
  stroke: "#1f2328",
  fill: "transparent",
  strokeWidth: 2,
  opacity: 1,
  dash: "solid",
  fontSize: 20,
};

export const DEFAULT_SHAPE_SIZE = { w: 160, h: 110 };
export const DEFAULT_NOTE_SIZE = { w: 180, h: 180 };

export function createElement(
  type: ElementType,
  x: number,
  y: number,
  style: Style,
): Element {
  const base = {
    id: uid(),
    x,
    y,
    w: 0,
    h: 0,
    stroke: style.stroke,
    fill: style.fill,
    strokeWidth: style.strokeWidth,
    opacity: style.opacity,
    dash: style.dash,
  };
  switch (type) {
    case "pen":
      return { ...base, type: "pen", points: [[0, 0]] };
    case "text":
      return { ...base, type: "text", text: "", fontSize: style.fontSize };
    case "note":
      return {
        ...base,
        type: "note",
        text: "",
        fontSize: 18,
        fill: style.fill === "transparent" ? NOTE_COLORS[0] : style.fill,
        stroke: "#1f2328",
        dash: "solid",
      };
    case "line":
    case "arrow":
      return { ...base, type };
    default:
      return { ...base, type };
  }
}

export const TOOL_FOR_KEY: Record<string, Tool> = {
  v: "select",
  h: "pan",
  p: "pen",
  e: "eraser",
  r: "rect",
  o: "ellipse",
  d: "diamond",
  l: "line",
  a: "arrow",
  t: "text",
  n: "note",
};

export function isShapeTool(tool: Tool): boolean {
  return (
    tool === "rect" ||
    tool === "ellipse" ||
    tool === "diamond" ||
    tool === "line" ||
    tool === "arrow" ||
    tool === "note"
  );
}

export function saveBoard(elements: Element[]) {
  try {
    const doc: BoardDoc = { version: 1, elements };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Storage full or unavailable — the board still works in-memory.
  }
}

export function loadBoard(): Element[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseBoard(raw);
  } catch {
    return null;
  }
}

/** Parses a board file, keeping only elements that look structurally valid. */
export function parseBoard(raw: string): Element[] | null {
  let doc: unknown;
  try {
    doc = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!doc || typeof doc !== "object") return null;
  const list = (doc as BoardDoc).elements;
  if (!Array.isArray(list)) return null;
  const types: ElementType[] = [
    "rect",
    "ellipse",
    "diamond",
    "line",
    "arrow",
    "pen",
    "text",
    "note",
  ];
  const out: Element[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const el = item as Element;
    if (!types.includes(el.type)) continue;
    if (typeof el.x !== "number" || typeof el.y !== "number") continue;
    if (el.type === "pen" && !Array.isArray(el.points)) continue;
    out.push({ ...el, id: el.id || uid() });
  }
  return out;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
