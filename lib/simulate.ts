/**
 * A rough load model for whatever is drawn on the board.
 *
 * The board already knows more than it looks: a stencil carries its icon, a
 * template node carries its name, and connectors carry a direction and both
 * ends. That is enough to read the picture as a graph, push traffic through it
 * and say which box gives way first.
 *
 * It is a queueing approximation, not a load test. Every number here is a
 * default you can argue with — the point is to make the argument concrete.
 */

import { bounds } from "./geometry";
import type { NodeIcon } from "./icons";
import type { Element, LineElement, ShapeElement } from "./types";

export type Role =
  | "client"
  | "dns"
  | "edge"
  | "balancer"
  | "gateway"
  | "app"
  | "worker"
  | "cache"
  | "database"
  | "queue"
  | "storage"
  | "search"
  | "auth"
  | "ops"
  | "unknown";

export interface RoleSpec {
  label: string;
  /** Requests a second one instance serves before it starts queueing. */
  capacity: number;
  /** Service time in milliseconds when it is not busy. */
  latency: number;
  instances: number;
  /** Share of requests answered here, which never reach what is behind it. */
  absorb: number;
  /** Divides its traffic between the things it points at, instead of calling each. */
  splits: boolean;
  /** Work behind it is asynchronous, so it leaves the user's clock here. */
  async: boolean;
}

const spec = (
  label: string,
  capacity: number,
  latency: number,
  instances = 1,
  extra: Partial<RoleSpec> = {},
): RoleSpec => ({
  label,
  capacity,
  latency,
  instances,
  absorb: 0,
  splits: false,
  async: false,
  ...extra,
});

export const ROLES: Record<Role, RoleSpec> = {
  client: spec("Client", 1e9, 0),
  dns: spec("DNS", 200000, 20),
  edge: spec("CDN / edge", 50000, 15, 1, { absorb: 0.8 }),
  balancer: spec("Load balancer", 20000, 2, 1, { splits: true }),
  gateway: spec("Gateway", 10000, 5),
  app: spec("App server", 500, 40, 2),
  worker: spec("Worker", 200, 120, 2, { async: true }),
  cache: spec("Cache", 40000, 1, 1, { absorb: 0.85 }),
  database: spec("Database", 1500, 8),
  queue: spec("Queue", 50000, 3, 1, { async: true }),
  storage: spec("Object storage", 20000, 25),
  search: spec("Search index", 2000, 20),
  auth: spec("Auth", 5000, 8),
  ops: spec("Monitoring", 100000, 1),
  unknown: spec("Service", 1000, 20),
};

/* ------------------------------ reading it ------------------------------- */

const BY_ICON: Partial<Record<NodeIcon, Role>> = {
  user: "client",
  users: "client",
  mobile: "client",
  browser: "client",
  dashboard: "client",
  cloud: "edge",
  globe: "edge",
  gateway: "gateway",
  balancer: "balancer",
  shield: "auth",
  lock: "auth",
  key: "auth",
  server: "app",
  servers: "app",
  chip: "app",
  worker: "worker",
  database: "database",
  cache: "cache",
  search: "search",
  bucket: "storage",
  file: "storage",
  queue: "queue",
  mail: "queue",
  chart: "ops",
  alert: "ops",
  clock: "ops",
};

/** Longest match wins, so "load balancer" beats "balancer" beats "lb". */
const BY_WORD: [string, Role][] = [
  ["route 53", "dns"],
  ["route53", "dns"],
  ["dns", "dns"],
  ["load balancer", "balancer"],
  ["balancer", "balancer"],
  ["api gateway", "gateway"],
  ["gateway", "gateway"],
  ["cloudfront", "edge"],
  ["cdn", "edge"],
  ["edge", "edge"],
  ["elasticache", "cache"],
  ["memcached", "cache"],
  ["redis", "cache"],
  ["cache", "cache"],
  ["eventbridge", "queue"],
  ["kinesis", "queue"],
  ["firehose", "queue"],
  ["kafka", "queue"],
  ["queue", "queue"],
  ["topic", "queue"],
  ["broker", "queue"],
  ["outbox", "queue"],
  ["sqs", "queue"],
  ["sns", "queue"],
  ["opensearch", "search"],
  ["elasticsearch", "search"],
  ["search", "search"],
  ["index", "search"],
  ["athena", "search"],
  ["object storage", "storage"],
  ["glacier", "storage"],
  ["bucket", "storage"],
  ["storage", "storage"],
  ["blob", "storage"],
  ["s3", "storage"],
  ["dynamodb", "database"],
  ["dynamo", "database"],
  ["postgres", "database"],
  ["aurora", "database"],
  ["mongo", "database"],
  ["mysql", "database"],
  ["redshift", "database"],
  ["database", "database"],
  ["replica", "database"],
  ["primary", "database"],
  ["shard", "database"],
  ["table", "database"],
  ["rds", "database"],
  ["db", "database"],
  ["consumer", "worker"],
  ["worker", "worker"],
  ["batch", "worker"],
  ["job", "worker"],
  ["etl", "worker"],
  ["relay", "worker"],
  ["cognito", "auth"],
  ["auth", "auth"],
  ["login", "auth"],
  ["token", "auth"],
  ["iam", "auth"],
  ["waf", "auth"],
  ["firewall", "auth"],
  ["cloudwatch", "ops"],
  ["monitor", "ops"],
  ["metric", "ops"],
  ["alert", "ops"],
  ["logs", "ops"],
  ["mobile app", "client"],
  ["web client", "client"],
  ["browser", "client"],
  ["client", "client"],
  ["user", "client"],
  ["visitor", "client"],
  ["fargate", "app"],
  ["lambda", "app"],
  ["service", "app"],
  ["server", "app"],
  ["api", "app"],
  ["ecs", "app"],
  ["eks", "app"],
  ["ec2", "app"],
  ["app", "app"],
];

export function roleOf(el: ShapeElement): Role {
  if (el.icon && BY_ICON[el.icon]) return BY_ICON[el.icon] as Role;
  const label = (el.label ?? "").toLowerCase();
  for (const [word, role] of BY_WORD) if (label.includes(word)) return role;
  return "unknown";
}

/** A node drawn as a pool reads as several instances of the same thing. */
function instancesFor(el: ShapeElement, role: Role): number {
  const label = (el.label ?? "").toLowerCase();
  if (
    el.icon === "servers" ||
    /pool|cluster|group|servers|auto scaling|replica set/.test(label)
  ) {
    return Math.max(ROLES[role].instances, 3);
  }
  return ROLES[role].instances;
}

export interface SimNode {
  id: string;
  label: string;
  role: Role;
  /** Requests a second per instance. */
  capacity: number;
  latency: number;
  instances: number;
  down: boolean;
  /** Traffic arriving, in requests a second. */
  load: number;
  /** load ÷ total capacity. 1 means it is exactly full. */
  utilisation: number;
  /** Queueing delay on top of the service time, in ms. */
  wait: number;
  reachable: boolean;
  /** On the synchronous path, so its latency is on the user's clock. */
  sync: boolean;
}

export interface SimEdge {
  from: string;
  to: string;
  /** Dashed connectors read as a side channel, off the request path. */
  dashed: boolean;
}

export interface SimGraph {
  nodes: SimNode[];
  edges: SimEdge[];
}

/**
 * A dashed, unfilled box drawn around other boxes is a VPC or a cluster, not a
 * thing that serves traffic — so anything containing two or more other nodes
 * is treated as a frame.
 */
function isContainer(el: ShapeElement, shapes: ShapeElement[]): boolean {
  const b = bounds(el);
  let inside = 0;
  for (const other of shapes) {
    if (other.id === el.id) continue;
    const o = bounds(other);
    if (o.x >= b.x && o.y >= b.y && o.x + o.w <= b.x + b.w && o.y + o.h <= b.y + b.h) {
      inside += 1;
    }
  }
  return inside >= 2;
}

export interface Overrides {
  capacity?: number;
  instances?: number;
  latency?: number;
}

export function buildGraph(
  elements: Element[],
  overrides: Map<string, Overrides> = new Map(),
  down: Set<string> = new Set(),
): SimGraph {
  const shapes = elements.filter(
    (el): el is ShapeElement =>
      (el.type === "rect" || el.type === "ellipse" || el.type === "diamond") &&
      !!el.label &&
      el.label.trim().length > 0,
  );
  const frames = new Set(
    shapes.filter((el) => isContainer(el, shapes)).map((el) => el.id),
  );
  const nodes: SimNode[] = shapes
    .filter((el) => !frames.has(el.id))
    .map((el) => {
      const role = roleOf(el);
      const base = ROLES[role];
      const o = overrides.get(el.id) ?? {};
      return {
        id: el.id,
        label: (el.label ?? "").replace(/\s+/g, " ").trim(),
        role,
        capacity: o.capacity ?? base.capacity,
        latency: o.latency ?? base.latency,
        instances: o.instances ?? instancesFor(el, role),
        down: down.has(el.id),
        load: 0,
        utilisation: 0,
        wait: 0,
        reachable: false,
        sync: false,
      };
    });

  const ids = new Set(nodes.map((n) => n.id));
  const edges: SimEdge[] = [];
  for (const el of elements) {
    if (el.type !== "arrow") continue;
    const line = el as LineElement;
    const from = line.startBinding?.id;
    const to = line.endBinding?.id;
    // An arrow that is not attached at both ends joins nothing we can follow.
    if (!from || !to || from === to || !ids.has(from) || !ids.has(to)) continue;
    edges.push({ from, to, dashed: el.dash === "dashed" });
  }
  return { nodes, edges };
}

/* -------------------------------- running -------------------------------- */

export interface Finding {
  id: string;
  severity: "critical" | "warning" | "note";
  title: string;
  detail: string;
  nodeIds: string[];
}

export interface SimResult {
  nodes: SimNode[];
  edges: SimEdge[];
  findings: Finding[];
  entryIds: string[];
  /** Traffic pushed in, requests a second. */
  rps: number;
  /** Requests a second arriving somewhere that cannot take them. */
  dropped: number;
  /** End-to-end time on the slowest synchronous path. */
  p50: number;
  p99: number;
  /** Node ids along that path. */
  path: string[];
  /** Multiple of the current traffic at which the first node fills up. */
  headroom: number;
  empty: boolean;
}

const MAX_WAIT = 4000;

/** What a dashed connector carries, as a share of the traffic beside it. */
const DASHED_SHARE = 0.1;

function queueWait(latency: number, utilisation: number): number {
  if (utilisation <= 0) return 0;
  // M/M/1: waiting grows as ρ/(1-ρ) and runs away as ρ approaches 1.
  if (utilisation >= 0.98) return MAX_WAIT;
  return Math.min(MAX_WAIT, latency * (utilisation / (1 - utilisation)));
}

/** Depth-first order that ignores back edges, so a cycle cannot loop forever. */
function order(nodes: SimNode[], out: Map<string, SimEdge[]>): string[] {
  const seen = new Set<string>();
  const stack = new Set<string>();
  const result: string[] = [];
  const visit = (id: string) => {
    if (seen.has(id) || stack.has(id)) return;
    stack.add(id);
    for (const e of out.get(id) ?? []) visit(e.to);
    stack.delete(id);
    seen.add(id);
    result.push(id);
  };
  for (const n of nodes) visit(n.id);
  return result.reverse();
}

export function simulate(
  elements: Element[],
  opts: {
    rps: number;
    overrides?: Map<string, Overrides>;
    down?: Set<string>;
  },
): SimResult {
  const graph = buildGraph(elements, opts.overrides, opts.down);
  const live = graph.nodes.filter((n) => !n.down);
  const liveIds = new Set(live.map((n) => n.id));
  const edges = graph.edges.filter((e) => liveIds.has(e.from) && liveIds.has(e.to));

  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = new Map<string, SimEdge[]>();
  const indegree = new Map<string, number>();
  for (const n of live) {
    out.set(n.id, []);
    indegree.set(n.id, 0);
  }
  for (const e of edges) {
    out.get(e.from)?.push(e);
    indegree.set(e.to, (indegree.get(e.to) ?? 0) + 1);
  }

  // Traffic starts at the clients, or at whatever nothing else points to.
  const clients = live.filter((n) => n.role === "client");
  const roots = live.filter(
    (n) => (indegree.get(n.id) ?? 0) === 0 && n.role !== "ops",
  );
  const entries = clients.length > 0 ? clients : roots;
  const entryIds = entries.map((n) => n.id);

  const empty = live.length === 0 || edges.length === 0;
  const share = entries.length > 0 ? opts.rps / entries.length : 0;
  for (const n of entries) n.load += share;

  const sequence = order(live, out);
  const done = new Set<string>();
  for (const id of sequence) {
    const node = byId.get(id);
    if (!node) continue;
    node.reachable = node.load > 0 || entryIds.includes(id);
    const outgoing = (out.get(id) ?? []).filter((e) => !done.has(e.to));
    const forwarded = node.load * (1 - ROLES[node.role].absorb);
    // A cache or CDN alongside other calls answers first, so only its misses
    // reach the rest of the fan-out.
    const absorbers = outgoing.filter((e) => {
      const target = byId.get(e.to);
      return target ? ROLES[target.role].absorb > 0 : false;
    });
    const covered = absorbers.reduce((max, e) => {
      const target = byId.get(e.to);
      return Math.max(max, target ? ROLES[target.role].absorb : 0);
    }, 0);
    const others = outgoing.filter((e) => !absorbers.includes(e));
    const splitBy = ROLES[node.role].splits ? Math.max(others.length, 1) : 1;
    // A dashed connector is the exception path — a retry, an alarm, a
    // dead-letter hop — so it carries a trickle, not the whole stream.
    const weight = (e: SimEdge) => (e.dashed ? DASHED_SHARE : 1);
    for (const e of absorbers) byId.get(e.to)!.load += forwarded * weight(e);
    for (const e of others) {
      byId.get(e.to)!.load += ((forwarded * (1 - covered)) / splitBy) * weight(e);
    }
    done.add(id);
  }

  for (const n of graph.nodes) {
    const total = Math.max(n.capacity * n.instances, 1);
    n.utilisation = n.load / total;
    n.wait = queueWait(n.latency, n.utilisation);
    if (n.load > 0) n.reachable = true;
  }

  /* ---- the synchronous path: what the user actually waits for ---- */

  const arriveAt = new Map<string, number>();
  const parent = new Map<string, string>();
  for (const id of entryIds) arriveAt.set(id, 0);
  for (const id of sequence) {
    const node = byId.get(id);
    if (!node || !arriveAt.has(id)) continue;
    node.sync = true;
    const here = arriveAt.get(id)! + node.latency + node.wait;
    for (const e of out.get(id) ?? []) {
      // Dashed means a side channel, and a queue hands the work on to someone
      // else — either way the user is not waiting for what comes next.
      if (e.dashed || ROLES[node.role].async) continue;
      if ((arriveAt.get(e.to) ?? -1) < here) {
        arriveAt.set(e.to, here);
        parent.set(e.to, id);
      }
    }
  }

  let slowest = "";
  let p50 = 0;
  for (const [id, at] of arriveAt) {
    const node = byId.get(id);
    if (!node) continue;
    const total = at + node.latency + node.wait;
    if (total > p50) {
      p50 = total;
      slowest = id;
    }
  }
  const path: string[] = [];
  for (let id = slowest; id; id = parent.get(id) ?? "") {
    path.unshift(id);
    if (path.length > live.length) break;
  }
  const p99 = path.reduce((sum, id) => {
    const n = byId.get(id);
    return n ? sum + n.latency * 2 + n.wait * 4 : sum;
  }, 0);

  const loaded = graph.nodes.filter((n) => n.load > 0 && !n.down);
  const headroom = loaded.reduce((min, n) => {
    const total = Math.max(n.capacity * n.instances, 1);
    return Math.min(min, total / Math.max(n.load, 0.001));
  }, Number.POSITIVE_INFINITY);
  const dropped = loaded.reduce(
    (worst, n) => Math.max(worst, n.load - n.capacity * n.instances),
    0,
  );

  return {
    nodes: graph.nodes,
    edges: graph.edges,
    findings: findings(graph, { entryIds, out, byId, headroom, path }),
    entryIds,
    rps: opts.rps,
    dropped: Math.max(0, dropped),
    p50,
    p99,
    path,
    headroom: Number.isFinite(headroom) ? headroom : 0,
    empty,
  };
}

/* ------------------------------- findings -------------------------------- */

export const formatRate = (n: number): string => {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 10) return `${Math.round(n)}`;
  return n.toFixed(1);
};

export const formatPct = (n: number): string => `${Math.round(n * 100)}%`;

export const formatMs = (n: number): string =>
  n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`;

/** Nodes still reachable from an entry once `without` is gone. */
function reachableWithout(
  entryIds: string[],
  out: Map<string, SimEdge[]>,
  without: string,
): Set<string> {
  const seen = new Set<string>();
  const queue = entryIds.filter((id) => id !== without);
  for (const id of queue) seen.add(id);
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const e of out.get(id) ?? []) {
      if (e.to === without || seen.has(e.to)) continue;
      seen.add(e.to);
      queue.push(e.to);
    }
  }
  return seen;
}

function findings(
  graph: SimGraph,
  ctx: {
    entryIds: string[];
    out: Map<string, SimEdge[]>;
    byId: Map<string, SimNode>;
    headroom: number;
    path: string[];
  },
): Finding[] {
  const list: Finding[] = [];
  const live = graph.nodes.filter((n) => !n.down);
  const serving = live.filter((n) => n.load > 0 && n.role !== "client");

  for (const n of graph.nodes.filter((n) => n.down)) {
    const reachable = reachableWithout(ctx.entryIds, ctx.out, n.id);
    const dark = live.filter((o) => !reachable.has(o.id) && o.id !== n.id);
    list.push({
      id: `down-${n.id}`,
      severity: "critical",
      title: `${n.label} is down`,
      detail:
        dark.length > 0
          ? `${dark.length} more ${dark.length === 1 ? "box" : "boxes"} go dark with it: ${dark
              .map((d) => d.label)
              .join(", ")}.`
          : "Traffic still has a way round it.",
      nodeIds: [n.id, ...dark.map((d) => d.id)],
    });
  }

  for (const n of [...serving].sort((a, b) => b.utilisation - a.utilisation)) {
    // Exactly full is tight, not broken — the warning below says so.
    if (n.utilisation > 1.01) {
      list.push({
        id: `over-${n.id}`,
        severity: "critical",
        title: `${n.label} is over capacity — ${formatPct(n.utilisation)}`,
        detail: `${formatRate(n.load)}/s arriving, ${formatRate(
          n.capacity * n.instances,
        )}/s served. About ${formatRate(
          n.load - n.capacity * n.instances,
        )}/s queue up or get dropped, and everything waiting on it slows down.`,
        nodeIds: [n.id],
      });
    } else if (n.utilisation >= 0.75) {
      list.push({
        id: `hot-${n.id}`,
        severity: "warning",
        title: `${n.label} is at ${formatPct(n.utilisation)}`,
        detail: `Queueing already adds about ${formatMs(
          n.wait,
        )} here. There is no room for a spike.`,
        nodeIds: [n.id],
      });
    }
  }

  // What gives way first, and how much room is left before it does.
  const first = serving
    .slice()
    .sort((a, b) => b.utilisation - a.utilisation)
    .find((n) => n.utilisation > 0);
  if (first && ctx.headroom > 1 && Number.isFinite(ctx.headroom)) {
    list.push({
      id: "headroom",
      severity: ctx.headroom < 2 ? "warning" : "note",
      title: `${first.label} gives way first, at about ${ctx.headroom.toFixed(1)}× this traffic`,
      detail: `Everything else has more room than that, so this is the one to size or spread.`,
      nodeIds: [first.id],
    });
  }

  /*
   * Single points of failure. Only for the pieces you run yourself — a managed
   * CDN, balancer or gateway is redundant inside, and flagging every box in a
   * chain teaches nobody anything. The three with the widest blast radius are
   * plenty.
   */
  const ownRoles: Role[] = [
    "app",
    "database",
    "cache",
    "queue",
    "search",
    "storage",
    "worker",
    "unknown",
  ];
  const spofs = live
    .filter((n) => n.instances === 1 && n.load > 0 && ownRoles.includes(n.role))
    .map((n) => {
      const reachable = reachableWithout(ctx.entryIds, ctx.out, n.id);
      const dark = live.filter((o) => !reachable.has(o.id) && o.id !== n.id);
      return { node: n, dark };
    })
    .filter((s) => s.dark.length > 0)
    .sort((a, b) => b.dark.length - a.dark.length)
    .slice(0, 3);
  for (const { node: n, dark } of spofs) {
    list.push({
      id: `spof-${n.id}`,
      severity: "warning",
      title: `${n.label} is a single point of failure`,
      detail: `There is one of it, and nothing else reaches ${dark
        .map((d) => d.label)
        .slice(0, 3)
        .join(", ")}${dark.length > 3 ? ` and ${dark.length - 3} more` : ""} if it stops.`,
      nodeIds: [n.id, ...dark.map((d) => d.id)],
    });
  }

  // A database being read directly, with nothing in front of it.
  for (const n of live) {
    if (n.role !== "database" || n.load <= 0) continue;
    const callers = graph.edges
      .filter((e) => e.to === n.id)
      .map((e) => ctx.byId.get(e.from))
      .filter((c): c is SimNode => !!c && !c.down);
    const cached = callers.some((c) =>
      (ctx.out.get(c.id) ?? []).some(
        (e) => ctx.byId.get(e.to)?.role === "cache",
      ),
    );
    if (callers.length > 0 && !cached) {
      list.push({
        id: `nocache-${n.id}`,
        severity: "note",
        title: `Every call reaches ${n.label}`,
        detail: `${callers
          .map((c) => c.label)
          .join(", ")} ${callers.length === 1 ? "talks" : "talk"} straight to it. A cache in front takes the repeated reads off it.`,
        nodeIds: [n.id, ...callers.map((c) => c.id)],
      });
    }
  }

  // A balancer in front of one server is a hop, not redundancy — unless that
  // one box is itself drawn as a pool.
  for (const n of live) {
    if (n.role !== "balancer") continue;
    const behind = ctx.out.get(n.id) ?? [];
    const pooled = behind.every((e) => (ctx.byId.get(e.to)?.instances ?? 1) > 1);
    if (behind.length <= 1 && !pooled) {
      list.push({
        id: `lonely-${n.id}`,
        severity: "note",
        title: `${n.label} points at one thing`,
        detail: "It spreads nothing and fails over to nothing until a second one is behind it.",
        nodeIds: [n.id],
      });
    }
  }

  // Slow work the user is made to wait for.
  for (const id of ctx.path) {
    const n = ctx.byId.get(id);
    if (!n || n.latency < 100 || n.role === "client") continue;
    list.push({
      id: `slow-${n.id}`,
      severity: "note",
      title: `${n.label} is on the request path and takes ${Math.round(n.latency)} ms`,
      detail: "A queue would move it off the user's clock and let the request come back now.",
      nodeIds: [n.id],
    });
  }

  if (serving.length > 0 && !live.some((n) => n.role === "client")) {
    list.push({
      id: "no-entry",
      severity: "note",
      title: "No client on the board",
      detail:
        "Traffic is entering at whatever nothing points to. Add a user or client box to say where it really comes from.",
      nodeIds: [],
    });
  }

  const rank = { critical: 0, warning: 1, note: 2 };
  return list.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
