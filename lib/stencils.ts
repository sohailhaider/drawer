import type { NodeIcon } from "./icons";
import { AWS_CATEGORIES, NODE_W, plainNode, type AwsCategory } from "./templates";
import type { ShapeElement } from "./types";

/** Icon nodes are a little taller than plain ones — the glyph needs the room. */
export const ICON_NODE_H = 78;

export interface Tone {
  stroke: string;
  fill: string;
}

/** Stencils borrow the AWS category colours, so mixed diagrams stay coherent. */
export const tone = (c: AwsCategory): Tone => ({
  stroke: AWS_CATEGORIES[c].color,
  fill: AWS_CATEGORIES[c].tint,
});

export const NEUTRAL: Tone = { stroke: "#1f2328", fill: "#f1f1ee" };
export const DANGER: Tone = { stroke: "#DD344C", fill: "#FCE9EC" };
export const GOOD: Tone = { stroke: "#01A88D", fill: "#E1F6F2" };

export const CLIENT = NEUTRAL;
export const EDGE = tone("network");
export const APP = tone("compute");
export const DATA = tone("database");
export const STORE = tone("storage");
export const MSG = tone("integration");
export const OPS = tone("management");
export const SEC = tone("security");

export interface Stencil {
  name: string;
  icon: NodeIcon;
  tone: Tone;
}

export interface StencilGroup {
  label: string;
  color: string;
  items: Stencil[];
}

const s = (name: string, icon: NodeIcon, t: Tone): Stencil => ({ name, icon, tone: t });

export const STENCIL_GROUPS: StencilGroup[] = [
  {
    label: "People & clients",
    color: NEUTRAL.stroke,
    items: [
      s("User", "user", CLIENT),
      s("Users", "users", CLIENT),
      s("Mobile app", "mobile", CLIENT),
      s("Web client", "browser", CLIENT),
      s("Dashboard", "dashboard", CLIENT),
    ],
  },
  {
    label: "Edge & delivery",
    color: EDGE.stroke,
    items: [
      s("Internet", "cloud", EDGE),
      s("CDN", "globe", EDGE),
      s("API gateway", "gateway", EDGE),
      s("Load balancer", "balancer", EDGE),
      s("Firewall", "shield", SEC),
    ],
  },
  {
    label: "Compute",
    color: APP.stroke,
    items: [
      s("Server", "server", APP),
      s("Server pool", "servers", APP),
      s("Worker", "worker", APP),
      s("Processor", "chip", APP),
    ],
  },
  {
    label: "Data",
    color: DATA.stroke,
    items: [
      s("Database", "database", DATA),
      s("Cache", "cache", DATA),
      s("Search index", "search", DATA),
      s("Object storage", "bucket", STORE),
      s("File", "file", STORE),
    ],
  },
  {
    label: "Messaging",
    color: MSG.stroke,
    items: [s("Queue", "queue", MSG), s("Notification", "mail", MSG)],
  },
  {
    label: "Ops & security",
    color: OPS.stroke,
    items: [
      s("Metrics", "chart", OPS),
      s("Alerts", "alert", OPS),
      s("Scheduler", "clock", OPS),
      s("Auth", "lock", SEC),
      s("Secret", "key", SEC),
    ],
  },
];

export const STENCILS: Stencil[] = STENCIL_GROUPS.flatMap((g) => g.items);

export function findStencil(name: string): Stencil | undefined {
  return STENCILS.find((item) => item.name === name);
}

/** A labelled node with a glyph — still an ordinary rect, so everything works. */
export function iconNode(
  stencil: Stencil,
  x: number,
  y: number,
  opts: { label?: string; w?: number; h?: number; tone?: Tone } = {},
): ShapeElement {
  const t = opts.tone ?? stencil.tone;
  return {
    ...plainNode(opts.label ?? stencil.name, x, y),
    w: opts.w ?? NODE_W,
    h: opts.h ?? ICON_NODE_H,
    stroke: t.stroke,
    fill: t.fill,
    icon: stencil.icon,
  };
}

/** Same, by stencil name — reads better inside diagram builders. */
export function icon(
  name: string,
  x: number,
  y: number,
  opts: { label?: string; w?: number; h?: number; tone?: Tone } = {},
): ShapeElement {
  const found = findStencil(name);
  if (!found) throw new Error(`Unknown stencil: ${name}`);
  return iconNode(found, x, y, opts);
}
