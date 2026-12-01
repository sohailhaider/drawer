import { applyBindings, bindPoint, bounds, centerOf, uid } from "./geometry";
import type { Element, LineElement, ShapeElement, TextElement } from "./types";

/* ------------------------------ AWS palette ------------------------------ */

export type AwsCategory =
  | "compute"
  | "storage"
  | "database"
  | "network"
  | "integration"
  | "analytics"
  | "security"
  | "management";

export const AWS_CATEGORIES: Record<
  AwsCategory,
  { label: string; color: string; tint: string }
> = {
  compute: { label: "Compute", color: "#ED7100", tint: "#FDF0E3" },
  storage: { label: "Storage", color: "#7AA116", tint: "#F0F5E3" },
  database: { label: "Database", color: "#C925D1", tint: "#FBE9FC" },
  network: { label: "Networking & delivery", color: "#8C4FFF", tint: "#F2ECFF" },
  integration: { label: "App integration", color: "#E7157B", tint: "#FDE7F0" },
  analytics: { label: "Analytics", color: "#01A88D", tint: "#E1F6F2" },
  security: { label: "Security & identity", color: "#DD344C", tint: "#FCE9EC" },
  management: { label: "Management", color: "#4D27AA", tint: "#EDE9F7" },
};

export interface AwsService {
  name: string;
  category: AwsCategory;
}

export const AWS_SERVICES: AwsService[] = [
  { name: "EC2", category: "compute" },
  { name: "Lambda", category: "compute" },
  { name: "ECS / Fargate", category: "compute" },
  { name: "EKS", category: "compute" },
  { name: "Auto Scaling", category: "compute" },
  { name: "Batch", category: "compute" },

  { name: "S3", category: "storage" },
  { name: "EBS", category: "storage" },
  { name: "EFS", category: "storage" },
  { name: "S3 Glacier", category: "storage" },

  { name: "RDS", category: "database" },
  { name: "Aurora", category: "database" },
  { name: "DynamoDB", category: "database" },
  { name: "ElastiCache", category: "database" },
  { name: "Redshift", category: "database" },
  { name: "OpenSearch", category: "database" },

  { name: "Route 53", category: "network" },
  { name: "CloudFront", category: "network" },
  { name: "API Gateway", category: "network" },
  { name: "Load Balancer", category: "network" },
  { name: "VPC", category: "network" },
  { name: "Global Accelerator", category: "network" },

  { name: "SQS", category: "integration" },
  { name: "SNS", category: "integration" },
  { name: "EventBridge", category: "integration" },
  { name: "Step Functions", category: "integration" },
  { name: "AppSync", category: "integration" },

  { name: "Kinesis", category: "analytics" },
  { name: "Data Firehose", category: "analytics" },
  { name: "Glue", category: "analytics" },
  { name: "Athena", category: "analytics" },
  { name: "EMR", category: "analytics" },
  { name: "QuickSight", category: "analytics" },

  { name: "IAM", category: "security" },
  { name: "Cognito", category: "security" },
  { name: "WAF & Shield", category: "security" },
  { name: "Secrets Manager", category: "security" },
  { name: "KMS", category: "security" },

  { name: "CloudWatch", category: "management" },
  { name: "CloudFormation", category: "management" },
];

export function findService(name: string): AwsService {
  return AWS_SERVICES.find((s) => s.name === name) ?? { name, category: "compute" };
}

/* ------------------------------- factories ------------------------------- */

export const NODE_W = 152;
export const NODE_H = 66;
const COL = 205;
const ROW = 118;
const CONNECTOR = "#616b7a";
export const CONNECTOR_WIDTH = 1;
const INK = "#1f2328";

/** Grid helpers — templates are laid out on columns and rows. */
export const gx = (col: number) => Math.round(col * COL);
export const gy = (row: number) => Math.round(row * ROW);

function baseShape(x: number, y: number, w: number, h: number): ShapeElement {
  return {
    id: uid(),
    type: "rect",
    x,
    y,
    w,
    h,
    stroke: INK,
    fill: "#ffffff",
    strokeWidth: 2,
    opacity: 1,
    dash: "solid",
    labelSize: 14,
    align: "center",
  };
}

export function serviceNode(
  service: AwsService,
  x: number,
  y: number,
  opts: { w?: number; h?: number; label?: string } = {},
): ShapeElement {
  const cat = AWS_CATEGORIES[service.category];
  return {
    ...baseShape(x, y, opts.w ?? NODE_W, opts.h ?? NODE_H),
    stroke: cat.color,
    fill: cat.tint,
    label: opts.label ?? service.name,
  };
}

export function plainNode(
  label: string,
  x: number,
  y: number,
  opts: Partial<ShapeElement> = {},
): ShapeElement {
  return { ...baseShape(x, y, NODE_W, NODE_H), label, ...opts };
}

function connector(
  from: { x: number; y: number },
  to: { x: number; y: number },
  opts: { dashed?: boolean; plain?: boolean } = {},
): LineElement {
  return {
    id: uid(),
    type: opts.plain ? "line" : "arrow",
    x: from.x,
    y: from.y,
    w: to.x - from.x,
    h: to.y - from.y,
    stroke: CONNECTOR,
    fill: "transparent",
    strokeWidth: CONNECTOR_WIDTH,
    opacity: 1,
    dash: opts.dashed ? "dashed" : "solid",
  };
}

function textAt(text: string, x: number, y: number, fontSize = 13): TextElement {
  return {
    id: uid(),
    type: "text",
    x,
    y,
    // Approximate — Board re-measures text on insert.
    w: text.length * fontSize * 0.55,
    h: fontSize * 1.3,
    stroke: fontSize >= 20 ? INK : CONNECTOR,
    fill: "transparent",
    strokeWidth: 1,
    opacity: 1,
    dash: "solid",
    text,
    fontSize,
  };
}

/* -------------------------------- builder -------------------------------- */

export class Sheet {
  private items: Element[] = [];
  private byKey = new Map<string, Element>();

  add<T extends Element>(el: T, key?: string): T {
    this.items.push(el);
    if (key) this.byKey.set(key, el);
    return el;
  }

  /** An AWS service node placed on the grid. */
  svc(key: string, col: number, row: number, name: string, label?: string) {
    return this.add(serviceNode(findService(name), gx(col), gy(row), { label }), key);
  }

  /** A neutral node placed on the grid. */
  node(key: string, col: number, row: number, label: string, opts: Partial<ShapeElement> = {}) {
    return this.add(plainNode(label, gx(col), gy(row), opts), key);
  }

  /** A free-floating box with its own size, for class/entity boxes. */
  box(key: string, x: number, y: number, w: number, h: number, label: string, opts: Partial<ShapeElement> = {}) {
    return this.add(
      { ...baseShape(x, y, w, h), label, align: "left", labelSize: 13, ...opts },
      key,
    );
  }

  text(text: string, x: number, y: number, fontSize?: number) {
    return this.add(textAt(text, x, y, fontSize));
  }

  title(text: string, x = 0, y = -78) {
    return this.add(textAt(text, x, y, 24));
  }

  /** A title with a one-line gloss under it, used by the playbook snippets. */
  caption(title: string, hint: string, y = -78) {
    this.title(title, 0, y);
    this.text(hint, 0, y + 34, 13);
  }

  /** Dashed container drawn behind everything else, e.g. a VPC or a cluster. */
  group(
    cols: [number, number],
    rows: [number, number],
    title: string,
    color = "#8C4FFF",
  ) {
    const pad = 22;
    const head = 30;
    const el: ShapeElement = {
      ...baseShape(
        gx(cols[0]) - pad,
        gy(rows[0]) - pad - head,
        (cols[1] - cols[0]) * COL + NODE_W + pad * 2,
        (rows[1] - rows[0]) * ROW + NODE_H + pad * 2 + head,
      ),
      stroke: color,
      fill: "transparent",
      strokeWidth: 1.5,
      dash: "dashed",
      label: title,
      align: "left",
      labelSize: 13,
    };
    // Group boxes go to the back so the nodes inside stay clickable.
    this.items.unshift(el);
    return el;
  }

  /**
   * Arrow between two placed items, anchored on the facing edges.
   * `label` is dropped near the midpoint.
   */
  link(
    fromKey: string,
    toKey: string,
    opts: { label?: string; dashed?: boolean; plain?: boolean } = {},
  ) {
    const a = this.byKey.get(fromKey);
    const b = this.byKey.get(toKey);
    if (!a || !b) return;
    const ab = bounds(a);
    const bb = bounds(b);
    // Same anchor rule the binding engine uses, so the preview matches the
    // diagram you actually get.
    const from = bindPoint(ab, "auto", centerOf(bb));
    const to = bindPoint(bb, "auto", centerOf(ab));

    // Bound at both ends, so dragging a node in an inserted template keeps
    // its arrows attached.
    this.add({
      ...connector(from, to, opts),
      startBinding: { id: a.id, side: "auto" },
      endBinding: { id: b.id, side: "auto" },
    });
    if (opts.label) {
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const horizontal = Math.abs(to.x - from.x) > Math.abs(to.y - from.y);
      const t = textAt(opts.label, 0, 0, 12);
      let x: number;
      let y: number;
      if (horizontal) {
        x = mx - t.w / 2;
        // A label wider than the gap between the nodes would sit on top of
        // them, so lift it clear of both instead.
        y =
          t.w > Math.abs(to.x - from.x) - 8
            ? Math.min(ab.y, bb.y) - t.h - 10
            : my - t.h - 6;
      } else {
        x = mx + 8;
        y = my - t.h / 2;
      }
      this.add({ ...t, x, y });
    }
  }

  build(): Element[] {
    // Resolve bound connectors up front so previews and insertions agree.
    return applyBindings(this.items);
  }
}

/* ------------------------------- templates ------------------------------- */

export type TemplateCategory = "system" | "lld";

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  build: () => Element[];
}

const threeTier = (): Element[] => {
  const s = new Sheet();
  s.title("Three-tier web application");
  s.node("users", 0, 1, "Users", { fill: "#f1f1ee", stroke: INK });
  s.svc("dns", 1, 1, "Route 53");
  s.svc("cdn", 2, 1, "CloudFront");
  s.svc("assets", 2, 0, "S3", "S3 — static assets");
  s.svc("alb", 3, 1, "Load Balancer", "Application Load Balancer");
  s.svc("app", 4, 1, "EC2", "EC2 Auto Scaling group");
  s.svc("cache", 5, 0, "ElastiCache");
  s.svc("db", 5, 1, "RDS", "RDS — Multi-AZ");
  s.group([3, 5], [0, 1], "VPC — private subnets");
  s.link("users", "dns", { label: "DNS" });
  s.link("dns", "cdn");
  s.link("cdn", "assets");
  s.link("cdn", "alb", { label: "cache miss" });
  s.link("alb", "app");
  s.link("app", "db", { label: "reads / writes" });
  s.link("app", "cache");
  return s.build();
};

const serverlessApi = (): Element[] => {
  const s = new Sheet();
  s.title("Serverless REST API");
  s.node("client", 0, 1, "Web / mobile client", { fill: "#f1f1ee", stroke: INK });
  s.svc("cdn", 1, 1, "CloudFront");
  s.svc("site", 1, 0, "S3", "S3 — static site");
  s.svc("auth", 2, 0, "Cognito");
  s.svc("api", 2, 1, "API Gateway");
  s.svc("fn", 3, 1, "Lambda", "Lambda — API handler");
  s.svc("db", 4, 1, "DynamoDB");
  s.svc("bus", 3, 2, "EventBridge");
  s.svc("worker", 4, 2, "Lambda", "Lambda — async worker");
  s.link("client", "cdn");
  s.link("cdn", "site");
  s.link("cdn", "api", { label: "/api/*" });
  s.link("auth", "api", { label: "JWT", dashed: true });
  s.link("api", "fn");
  s.link("fn", "db");
  s.link("fn", "bus", { label: "domain events" });
  s.link("bus", "worker");
  return s.build();
};

const eventDriven = (): Element[] => {
  const s = new Sheet();
  s.title("Event-driven processing");
  s.node("producer", 0, 1, "Producer service", { fill: "#f1f1ee", stroke: INK });
  s.svc("topic", 1, 1, "SNS", "SNS topic");
  s.svc("queue", 2, 1, "SQS", "SQS queue");
  s.svc("dlq", 2, 2, "SQS", "SQS dead-letter queue");
  s.svc("worker", 3, 1, "Lambda", "Lambda consumer");
  s.svc("db", 4, 1, "DynamoDB");
  s.svc("archive", 4, 2, "S3", "S3 — event archive");
  s.svc("alarms", 3, 0, "CloudWatch", "CloudWatch alarms");
  s.link("producer", "topic", { label: "publish" });
  s.link("topic", "queue", { label: "fan-out" });
  s.link("queue", "worker", { label: "poll" });
  s.link("queue", "dlq", { label: "after N retries", dashed: true });
  s.link("worker", "db");
  s.link("worker", "archive");
  s.link("worker", "alarms", { dashed: true });
  return s.build();
};

const microservices = (): Element[] => {
  const s = new Sheet();
  s.title("Microservices on ECS");
  s.node("users", 0, 1, "Users", { fill: "#f1f1ee", stroke: INK });
  s.svc("alb", 1, 1, "Load Balancer", "Application Load Balancer");
  s.svc("orders", 2, 0, "ECS / Fargate", "Orders service");
  s.svc("payments", 2, 1, "ECS / Fargate", "Payments service");
  s.svc("shipping", 2, 2, "ECS / Fargate", "Shipping service");
  s.svc("ordersDb", 3, 0, "RDS", "RDS — orders");
  s.svc("paymentsDb", 3, 1, "DynamoDB", "DynamoDB — payments");
  s.svc("queue", 3, 2, "SQS", "SQS — shipment jobs");
  s.group([2, 2], [0, 2], "ECS cluster (Fargate)", "#ED7100");
  s.link("users", "alb");
  s.link("alb", "orders");
  s.link("alb", "payments");
  s.link("alb", "shipping");
  s.link("orders", "ordersDb");
  s.link("payments", "paymentsDb");
  s.link("shipping", "queue");
  return s.build();
};

const analyticsPipeline = (): Element[] => {
  const s = new Sheet();
  s.title("Streaming analytics pipeline");
  s.node("apps", 0, 1, "Applications", { fill: "#f1f1ee", stroke: INK });
  s.svc("stream", 1, 1, "Kinesis", "Kinesis Data Streams");
  s.svc("firehose", 2, 1, "Data Firehose");
  s.svc("lake", 3, 1, "S3", "S3 — data lake");
  s.svc("glue", 4, 1, "Glue", "Glue — ETL & catalog");
  s.svc("athena", 5, 1, "Athena");
  s.svc("warehouse", 4, 2, "Redshift");
  s.svc("bi", 5, 2, "QuickSight");
  s.link("apps", "stream", { label: "events" });
  s.link("stream", "firehose");
  s.link("firehose", "lake", { label: "batched" });
  s.link("lake", "glue");
  s.link("glue", "athena", { label: "ad-hoc SQL" });
  s.link("glue", "warehouse");
  s.link("warehouse", "bi");
  return s.build();
};

const interviewCanvas = (): Element[] => {
  const s = new Sheet();
  const W = 900;
  const H = 140;
  const lanes = [
    ["1 · Clients", "Web, mobile, third-party callers"],
    ["2 · Edge & API", "DNS, CDN, gateway, auth, rate limits"],
    ["3 · Services", "Stateless compute, queues, workers"],
    ["4 · Data", "Primary store, cache, blobs, search"],
  ];
  s.title("System design canvas");
  lanes.forEach(([name, hint], i) => {
    const y = i * (H + 18);
    s.add({
      ...baseShape(0, y, W, H),
      stroke: "#c9c9c2",
      fill: "transparent",
      strokeWidth: 1.5,
      dash: "dashed",
      label: name,
      align: "left",
      labelSize: 14,
    });
    s.text(hint, 14, y + 36, 12);
  });
  const noteX = W + 36;
  [
    ["Functional requirements", "#ffe9a3"],
    ["Scale: QPS, data size,\nlatency budget", "#cfe8ff"],
    ["Trade-offs & bottlenecks", "#d3f2dd"],
  ].forEach(([text, color], i) => {
    s.add({
      id: uid(),
      type: "note",
      x: noteX,
      y: i * 196,
      w: 180,
      h: 180,
      stroke: INK,
      fill: color,
      strokeWidth: 1,
      opacity: 1,
      dash: "solid",
      text,
      fontSize: 18,
    });
  });
  return s.build();
};

const classDiagram = (): Element[] => {
  const s = new Sheet();
  const line = "─────────────────────";
  s.title("Class diagram");
  s.box(
    "service",
    0,
    0,
    250,
    164,
    `OrderService\n${line}\n- repo: OrderRepository\n- gateway: PaymentGateway\n${line}\n+ place(cart): Order\n+ cancel(id): void`,
  );
  s.box(
    "repo",
    330,
    0,
    250,
    140,
    `OrderRepository\n${line}\n+ save(order): Order\n+ findById(id): Order?\n+ findByUser(id): Order[]`,
  );
  s.box(
    "gateway",
    0,
    230,
    250,
    124,
    `«interface» PaymentGateway\n${line}\n+ charge(amount): Receipt\n+ refund(id): void`,
    { fill: "#f6f6f3" },
  );
  s.box(
    "stripe",
    330,
    230,
    250,
    124,
    `StripeGateway\n${line}\n- client: StripeClient\n+ charge(amount): Receipt\n+ refund(id): void`,
  );
  s.link("service", "repo", { label: "uses" });
  s.link("service", "gateway", { label: "uses" });
  s.link("stripe", "gateway", { label: "implements", dashed: true });
  return s.build();
};

const sequenceDiagram = (): Element[] => {
  const s = new Sheet();
  const actors = ["Client", "API Gateway", "OrderService", "Database"];
  const colX = 200;
  const w = 150;
  const top = 0;
  const bottom = 430;
  s.title("Sequence — place an order");
  actors.forEach((name, i) => {
    const x = i * colX;
    s.add({ ...baseShape(x, top, w, 48), label: name, labelSize: 13, fill: "#f1f1ee" });
    s.add(
      connector(
        { x: x + w / 2, y: top + 48 },
        { x: x + w / 2, y: bottom },
        { dashed: true, plain: true },
      ),
    );
  });
  const center = (i: number) => i * colX + w / 2;
  const messages: [number, number, string, boolean][] = [
    [0, 1, "POST /orders", false],
    [1, 2, "createOrder(cart)", false],
    [2, 3, "INSERT order", false],
    [3, 2, "order id", true],
    [2, 1, "Order", true],
    [1, 0, "201 Created", true],
  ];
  messages.forEach(([from, to, label, isReturn], i) => {
    const y = 100 + i * 54;
    const x1 = center(from);
    const x2 = center(to);
    s.add(connector({ x: x1, y }, { x: x2, y }, { dashed: isReturn }));
    const t = textAt(label, 0, 0, 12);
    s.add({ ...t, x: (x1 + x2) / 2 - t.w / 2, y: y - t.h - 6 });
  });
  return s.build();
};

const stateMachine = (): Element[] => {
  const s = new Sheet();
  s.title("State machine — order lifecycle");
  const oval = (key: string, col: number, row: number, label: string, fill = "#ffffff") =>
    s.add(
      {
        ...baseShape(gx(col), gy(row), 150, 76),
        type: "ellipse",
        label,
        fill,
      } as ShapeElement,
      key,
    );
  oval("idle", 0, 0, "Created", "#f1f1ee");
  oval("pending", 1, 0, "Pending payment");
  oval("paid", 2, 0, "Paid");
  oval("shipped", 3, 0, "Shipped", "#d3f2dd");
  oval("failed", 1.5, 1.2, "Payment failed", "#ffd0cf");
  s.link("idle", "pending", { label: "submit" });
  s.link("pending", "paid", { label: "payment ok" });
  s.link("paid", "shipped", { label: "dispatch" });
  s.link("pending", "failed", { label: "declined" });
  s.link("failed", "pending", { label: "retry", dashed: true });
  return s.build();
};

const erDiagram = (): Element[] => {
  const s = new Sheet();
  const line = "─────────────────────";
  s.title("Entity relationships");
  s.box(
    "users",
    0,
    0,
    240,
    140,
    `users\n${line}\nid            PK\nemail         unique\nname\ncreated_at`,
    { fill: "#dbe8ff" },
  );
  s.box(
    "orders",
    320,
    0,
    240,
    158,
    `orders\n${line}\nid            PK\nuser_id       FK → users\nstatus\ntotal_cents\nplaced_at`,
    { fill: "#dbe8ff" },
  );
  s.box(
    "order_items",
    640,
    0,
    240,
    158,
    `order_items\n${line}\nid            PK\norder_id      FK → orders\nsku\nqty\nunit_cents`,
    { fill: "#dbe8ff" },
  );
  s.box(
    "payments",
    320,
    230,
    240,
    140,
    `payments\n${line}\nid            PK\norder_id      FK → orders\nprovider_ref\ncaptured_at`,
    { fill: "#d3f2dd" },
  );
  s.link("users", "orders", { label: "1 : N" });
  s.link("orders", "order_items", { label: "1 : N" });
  s.link("orders", "payments", { label: "1 : N" });
  return s.build();
};

export const TEMPLATES: TemplateDef[] = [
  {
    id: "three-tier",
    name: "Three-tier web app",
    description: "Route 53 → CloudFront → ALB → EC2 → RDS, with cache and static assets.",
    category: "system",
    build: threeTier,
  },
  {
    id: "serverless-api",
    name: "Serverless REST API",
    description: "API Gateway, Lambda and DynamoDB with Cognito auth and async events.",
    category: "system",
    build: serverlessApi,
  },
  {
    id: "event-driven",
    name: "Event-driven processing",
    description: "SNS fan-out into SQS, Lambda consumers, dead-letter queue and archive.",
    category: "system",
    build: eventDriven,
  },
  {
    id: "microservices",
    name: "Microservices on ECS",
    description: "ALB in front of Fargate services, each with its own data store.",
    category: "system",
    build: microservices,
  },
  {
    id: "analytics",
    name: "Streaming analytics",
    description: "Kinesis → Firehose → S3 lake → Glue → Athena, Redshift and QuickSight.",
    category: "system",
    build: analyticsPipeline,
  },
  {
    id: "interview-canvas",
    name: "System design canvas",
    description: "Empty lanes for clients, edge, services and data, plus prompt notes.",
    category: "system",
    build: interviewCanvas,
  },
  {
    id: "class-diagram",
    name: "Class diagram",
    description: "Classes with fields and methods, an interface and an implementation.",
    category: "lld",
    build: classDiagram,
  },
  {
    id: "sequence",
    name: "Sequence diagram",
    description: "Four participants with lifelines, calls and dashed return messages.",
    category: "lld",
    build: sequenceDiagram,
  },
  {
    id: "state-machine",
    name: "State machine",
    description: "States and labelled transitions for an order lifecycle.",
    category: "lld",
    build: stateMachine,
  },
  {
    id: "er-diagram",
    name: "ER diagram",
    description: "Tables with keys and columns, joined by 1 : N relationships.",
    category: "lld",
    build: erDiagram,
  },
];
