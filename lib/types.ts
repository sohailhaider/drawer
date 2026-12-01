import type { NodeIcon } from "./icons";

export type Tool =
  | "select"
  | "pan"
  | "pen"
  | "eraser"
  | "rect"
  | "ellipse"
  | "diamond"
  | "line"
  | "arrow"
  | "text"
  | "note";

export type Dash = "solid" | "dashed" | "dotted";

export type Align = "left" | "center" | "right";

export interface BaseElement {
  id: string;
  /** Top-left of the element's own box, in world coordinates. */
  x: number;
  y: number;
  w: number;
  h: number;
  stroke: string;
  /** "transparent" means no fill. */
  fill: string;
  strokeWidth: number;
  opacity: number;
  dash: Dash;
  /** Text styling — ignored by elements that draw no text. */
  bold?: boolean;
  align?: Align;
}

export interface ShapeElement extends BaseElement {
  type: "rect" | "ellipse" | "diamond";
  /** Text bound to the shape — it moves and resizes with it. */
  label?: string;
  labelSize?: number;
  labelColor?: string;
  /** Glyph drawn above the label, with the label laid out under it. */
  icon?: NodeIcon;
}

export type Side = "top" | "right" | "bottom" | "left";

/** Which edge of a bound element a connector attaches to. */
export type BindSide = "auto" | Side;

export interface Binding {
  id: string;
  side: BindSide;
}

export interface LineElement extends BaseElement {
  /** Goes from (x, y) to (x + w, y + h) unless an end is bound. */
  type: "line" | "arrow";
  /** When set, the endpoint tracks that element and the coords are derived. */
  startBinding?: Binding;
  endBinding?: Binding;
  /**
   * Anchor sides resolved by applyBindings. Derived state — they drive the
   * curve, so a connector leaves and arrives square to the shapes it joins.
   */
  startSide?: Side;
  endSide?: Side;
}

export interface PenElement extends BaseElement {
  type: "pen";
  /** Points relative to (x, y). */
  points: [number, number][];
}

export interface TextElement extends BaseElement {
  type: "text";
  text: string;
  fontSize: number;
}

export interface NoteElement extends BaseElement {
  type: "note";
  text: string;
  fontSize: number;
  /** Draws the first paragraph as a heading, so a note can carry a title. */
  titleBold?: boolean;
}

export type Element =
  | ShapeElement
  | LineElement
  | PenElement
  | TextElement
  | NoteElement;

export type ElementType = Element["type"];

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export type Handle =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "start"
  | "end";

export interface Style {
  stroke: string;
  fill: string;
  strokeWidth: number;
  opacity: number;
  dash: Dash;
  fontSize: number;
}

export interface BoardDoc {
  version: 1;
  elements: Element[];
}
