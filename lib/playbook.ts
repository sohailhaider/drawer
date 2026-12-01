/**
 * The playbook: common problems, and the pieces people reach for to fix them.
 *
 * Every solution builds a small captioned diagram, so picking one both answers
 * "what do I add?" and drops a drawing of it onto the board.
 */

import { ICON_NODE_H, DANGER, GOOD, NEUTRAL, DATA, MSG, OPS, icon } from "./stencils";
import { Sheet, gx, gy } from "./templates";
import type { Element } from "./types";

type IconOpts = Parameters<typeof icon>[3];

/** Places a stencil on the template grid and remembers it for `link`. */
function put(
  s: Sheet,
  key: string,
  col: number,
  row: number,
  name: string,
  opts: IconOpts = {},
) {
  return s.add(icon(name, gx(col), gy(row), opts), key);
}

/** A line of explanation under the diagram. */
function footnote(s: Sheet, text: string, row: number, col = 0) {
  s.text(text, gx(col), gy(row) + ICON_NODE_H + 28, 12.5);
}

/* ------------------------------ start here ------------------------------- */

const oneServer = (): Element[] => {
  const s = new Sheet();
  s.caption("One server", "One request, one round trip");
  put(s, "client", 0, 0, "Web client");
  put(s, "server", 1, 0, "Server");
  put(s, "db", 2, 0, "Database");
  s.link("client", "server", { label: "POST /votes" });
  s.link("server", "db", { label: "SQL" });
  footnote(
    s,
    "About 200 ms a request and a few hundred a second — and one of everything to lose.",
    0,
  );
  return s.build();
};

/* ------------------------------ more traffic ----------------------------- */

const loadBalancer = (): Element[] => {
  const s = new Sheet();
  s.caption("Load balancer", "Spread requests over stateless servers");
  put(s, "users", 0, 1, "Users");
  put(s, "lb", 1, 1, "Load balancer");
  put(s, "a", 2, 0, "Server", { label: "Server A" });
  put(s, "b", 2, 1, "Server", { label: "Server B" });
  put(s, "c", 2, 2, "Server", { label: "Server C" });
  s.link("users", "lb");
  s.link("lb", "a");
  s.link("lb", "b");
  s.link("lb", "c");
  footnote(
    s,
    "Round robin by default, health checks take a sick server out, and the next server is a config change rather than a rewrite.",
    2,
  );
  return s.build();
};

const scaleOut = (): Element[] => {
  const s = new Sheet();
  s.caption(
    "Scale out, not up",
    "Add servers while load is high, give them back after",
    -124,
  );
  put(s, "lb", 0, 1, "Load balancer");
  put(s, "a", 1, 0, "Server");
  put(s, "b", 1, 1, "Server");
  s.add(
    { ...icon("Server", gx(1), gy(2), { label: "Server (added)" }), dash: "dashed" },
    "c",
  );
  put(s, "cpu", 2, 1, "Metrics", { label: "CPU > 60%" });
  s.group([1, 1], [0, 2], "Auto scaling group · 2 → 10", "#ED7100");
  s.link("lb", "a");
  s.link("lb", "b");
  s.link("cpu", "c", { label: "+1 server", dashed: true });
  footnote(
    s,
    "Scaling back down matters as much: you pay for the peak only while the peak lasts.",
    2,
  );
  return s.build();
};

const statelessServers = (): Element[] => {
  const s = new Sheet();
  s.caption("Stateless servers", "Session state in a shared store, not in one server's memory");
  put(s, "a", 0, 0, "Server", { label: "Server A" });
  put(s, "b", 0, 1, "Server", { label: "Server B" });
  put(s, "store", 1.4, 0.5, "Cache", { label: "Session store" });
  s.link("a", "store");
  s.link("b", "store", { label: "read / write session" });
  footnote(
    s,
    "The cookie carries a token, not the data — so any server can take the next request, and a server can die without logging anyone out.",
    1,
  );
  return s.build();
};

/* ------------------------------- slow reads ------------------------------ */

const indexes = (): Element[] => {
  const s = new Sheet();
  s.caption("Index", "Find the rows without reading the whole table");
  s.box("q", 0, 0, 330, 58, "SELECT * FROM votes WHERE group_id = 42", {
    align: "center",
  });
  s.box("scan", 430, -52, 260, 58, "Full scan · 2 000 000 rows", {
    align: "center",
    stroke: DANGER.stroke,
    fill: DANGER.fill,
  });
  s.box("seek", 430, 52, 260, 58, "Index lookup · 120 rows", {
    align: "center",
    stroke: GOOD.stroke,
    fill: GOOD.fill,
  });
  s.link("q", "scan", { label: "no index", dashed: true });
  s.link("q", "seek", { label: "with an index" });
  s.text("CREATE INDEX votes_by_group ON votes (group_id);", 0, 160, 13);
  s.text(
    "An index costs you write speed and disk — add the ones your slow queries ask for, not one per column.",
    0,
    190,
    12.5,
  );
  return s.build();
};

const caching = (): Element[] => {
  const s = new Sheet();
  s.caption("Cache", "Keep the answer, skip the work");
  put(s, "app", 0, 0, "Server", { label: "App server" });
  put(s, "cache", 1, 0, "Cache");
  put(s, "db", 2, 0, "Database");
  s.link("app", "cache", { label: "1 · look" });
  s.link("cache", "db", { label: "2 · miss" });
  footnote(
    s,
    "Hit: under a millisecond. Miss: read the database, then store the answer with a TTL. Decide how stale is too stale — that is your TTL.",
    0,
  );
  return s.build();
};

const readReplicas = (): Element[] => {
  const s = new Sheet();
  s.caption("Read replicas", "Writes to the primary, reads from the copies");
  put(s, "app", 0, 1, "Server", { label: "App servers" });
  put(s, "primary", 1, 1, "Database", { label: "Primary" });
  put(s, "r1", 2, 0, "Database", { label: "Replica" });
  put(s, "r2", 2, 2, "Database", { label: "Replica" });
  s.link("app", "primary", { label: "writes" });
  s.link("primary", "r1", { label: "stream", dashed: true });
  s.link("primary", "r2", { dashed: true });
  footnote(
    s,
    "Reads go to the replicas. They lag by milliseconds, so don't read a user's own write back from one.",
    2,
  );
  return s.build();
};

/* ---------------------------- data outgrows one -------------------------- */

const sharding = (): Element[] => {
  const s = new Sheet();
  s.caption("Shards", "Split the data; each server owns a slice");
  s.add(
    icon("Server", 234, 0, { w: 300, label: "App · shard = group_id % 4" }),
    "router",
  );
  ["Shard 0", "Shard 1", "Shard 2", "Shard 3"].forEach((label, i) => {
    put(s, `s${i}`, i, 1, "Database", { label });
    s.link("router", `s${i}`);
  });
  footnote(
    s,
    "Pick a key that spreads evenly and that most queries already carry. Cross-shard queries and re-sharding are the bill.",
    1,
  );
  return s.build();
};

const objectStorage = (): Element[] => {
  const s = new Sheet();
  s.caption("Object storage & CDN", "Big files out of the database, served from nearby");
  put(s, "app", 0, 0, "Server", { label: "App server" });
  put(s, "client", 0, 1, "Web client");
  put(s, "cdn", 1, 1, "CDN");
  put(s, "bucket", 2, 1, "Object storage");
  s.link("client", "cdn", { label: "GET /img/42.jpg" });
  s.link("cdn", "bucket", { label: "miss · fetch once" });
  s.link("app", "client", { dashed: true });
  footnote(
    s,
    "Uploads go straight to the bucket with a signed URL, reads come back from the edge — the bytes never pass through your database or your app servers.",
    1,
  );
  return s.build();
};

/* ------------------------------- slow work ------------------------------- */

const messageQueue = (): Element[] => {
  const s = new Sheet();
  s.caption("Message queue", "Accept now, do the slow work later");
  put(s, "client", 0, 0, "Mobile app", { label: "Client" });
  put(s, "api", 1, 0, "Server", { label: "API" });
  put(s, "queue", 2, 0, "Queue");
  put(s, "worker", 3, 0, "Worker");
  put(s, "db", 3, 1, "Database");
  s.link("client", "api", { label: "request" });
  s.link("api", "queue", { label: "enqueue" });
  s.link("queue", "worker", { label: "poll" });
  s.link("worker", "db");
  footnote(
    s,
    "The request comes back in 40 ms; the email, the PDF and the thumbnail happen after. The queue is also your shock absorber in a spike.",
    1,
  );
  return s.build();
};

const deadLetters = (): Element[] => {
  const s = new Sheet();
  s.caption("Dead-letter queue", "Park what keeps failing instead of retrying for ever");
  put(s, "queue", 0, 0, "Queue");
  put(s, "worker", 1, 0, "Worker");
  put(s, "dlq", 0, 1, "Queue", { label: "Dead-letter queue", tone: DANGER });
  put(s, "alert", 1, 1, "Alerts");
  s.link("queue", "worker", { label: "poll" });
  s.link("queue", "dlq", { label: "after 5 tries", dashed: true });
  s.link("dlq", "alert", { dashed: true });
  footnote(
    s,
    "Alert on anything that lands there. One poison message must never stall everything queued behind it.",
    1,
  );
  return s.build();
};

/* ------------------------------- duplicates ------------------------------ */

const idempotency = (): Element[] => {
  const s = new Sheet();
  s.caption("Idempotency key", "The same request twice counts once");
  s.box("first", 0, 0, 260, 58, "POST /votes · key k7f2", {
    align: "center",
    stroke: MSG.stroke,
    fill: MSG.fill,
  });
  s.box("retry", 0, 110, 260, 58, "POST /votes · key k7f2 — retry", {
    align: "center",
    stroke: DANGER.stroke,
    fill: DANGER.fill,
  });
  s.add(icon("Server", 350, 55, { label: "API" }), "api");
  s.box("row", 590, 84, 260, 58, "1 vote · ben · group 42", {
    align: "center",
    stroke: GOOD.stroke,
    fill: GOOD.fill,
  });
  s.link("first", "api");
  s.link("retry", "api", { label: "same key", dashed: true });
  s.link("api", "row");
  s.text("INSERT … ON CONFLICT (idempotency_key) DO NOTHING", 0, 210, 13);
  s.text(
    "Networks retry, queues deliver twice, users double-tap. Make the second one a no-op that returns the first answer.",
    0,
    240,
    12.5,
  );
  return s.build();
};

const outbox = (): Element[] => {
  const s = new Sheet();
  s.caption("Transactional outbox", "The row and the event commit together", -124);
  put(s, "app", 0, 0, "Server", { label: "Service" });
  put(s, "row", 1, 0, "Database", { label: "orders row" });
  put(s, "outbox", 1, 1, "Database", { label: "outbox row" });
  put(s, "relay", 2, 1, "Worker", { label: "Relay" });
  put(s, "topic", 3, 1, "Queue", { label: "Topic" });
  s.group([1, 1], [0, 1], "one transaction", DATA.stroke);
  s.link("app", "row");
  s.link("app", "outbox");
  s.link("outbox", "relay", { label: "poll" });
  s.link("relay", "topic", { label: "publish" });
  footnote(
    s,
    "No more \"saved but never published\", and no more published and then rolled back.",
    1,
  );
  return s.build();
};

/* --------------------------------- abuse --------------------------------- */

const rateLimiting = (): Element[] => {
  const s = new Sheet();
  s.caption("Rate limiting", "A token bucket per caller");
  put(s, "good", 0, 0, "Users", { label: "Client A · 5/s" });
  put(s, "bad", 0, 1, "Users", { label: "Client B · 500/s", tone: DANGER });
  s.add(
    icon("API gateway", gx(1), gy(0.5), { w: 210, label: "Limiter · 10 tokens, +1/s" }),
    "gate",
  );
  s.add(icon("Server", gx(2.4), gy(0.5), { label: "API" }), "api");
  s.link("good", "gate");
  s.link("bad", "gate");
  s.link("gate", "api", { label: "under the limit" });
  footnote(
    s,
    "Everything over it gets 429 Too Many Requests and a Retry-After, while the bucket refills. Limit per user or per key, not per IP alone.",
    1,
  );
  return s.build();
};

/* ------------------------------ broken parts ----------------------------- */

const timeouts = (): Element[] => {
  const s = new Sheet();
  s.caption("Timeouts & backoff", "Give up early, then retry slower");
  put(s, "caller", 0, 0, "Server", { label: "Caller" });
  put(s, "dep", 1.6, 0, "Server", { label: "Payment API", tone: DANGER });
  s.link("caller", "dep", { label: "timeout 1 s" });
  ["1 s", "2 s", "4 s", "8 s"].forEach((label, i) => {
    s.box(`t${i}`, i * 120, 150, 86, 44, label, { align: "center" });
    if (i > 0) s.link(`t${i - 1}`, `t${i}`);
  });
  s.text("retry 1 · retry 2 · retry 3 · retry 4, each with jitter", 0, 212, 12.5);
  s.text(
    "No timeout means one slow dependency quietly holds every thread you have. Retrying with no backoff finishes the job for it.",
    0,
    238,
    12.5,
  );
  return s.build();
};

const circuitBreaker = (): Element[] => {
  const s = new Sheet();
  s.caption("Circuit breaker", "Stop calling what is already broken");
  s.node("closed", 0, 0, "Closed", { stroke: GOOD.stroke, fill: GOOD.fill });
  s.node("open", 2, 0, "Open", { stroke: DANGER.stroke, fill: DANGER.fill });
  s.node("half", 1, 1, "Half-open", { stroke: NEUTRAL.stroke, fill: NEUTRAL.fill });
  s.link("closed", "open", { label: "5 failures in a row" });
  s.link("open", "half", { label: "after 30 s" });
  s.link("half", "closed", { label: "1 success" });
  s.text(
    "Still failing in half-open? Straight back to open, and wait longer this time.",
    0,
    gy(1) + 96,
    12.5,
  );
  s.text(
    "While it is open, fail fast and serve the fallback — don't pile more work on a sick dependency.",
    0,
    gy(1) + 122,
    12.5,
  );
  return s.build();
};

const monitoring = (): Element[] => {
  const s = new Sheet();
  s.caption("Monitoring & alerts", "Know before your users tell you");
  put(s, "svc", 0, 0.5, "Server pool", { label: "Services" });
  put(s, "metrics", 1, 0, "Metrics", { label: "p50 · p99" });
  put(s, "logs", 1, 1, "File", { label: "Logs & traces", tone: OPS });
  put(s, "alert", 2, 0, "Alerts", { label: "Page on-call", tone: DANGER });
  s.link("svc", "metrics");
  s.link("svc", "logs");
  s.link("metrics", "alert", { label: "p99 > 1 s for 5 min" });
  footnote(
    s,
    "Watch four things: latency, traffic, errors, saturation. Alert on what a user would feel, not on CPU.",
    1,
  );
  return s.build();
};

/* -------------------------------- catalogue ------------------------------- */

export interface PlaybookFix {
  id: string;
  name: string;
  summary: string;
  build: () => Element[];
}

export interface PlaybookProblem {
  id: string;
  /** The problem, in the words someone would use to describe it. */
  symptom: string;
  detail: string;
  color: string;
  fixes: PlaybookFix[];
}

export const PLAYBOOK: PlaybookProblem[] = [
  {
    id: "baseline",
    symptom: "Start here — one server",
    detail: "Everything on one box. Know what that costs before adding a single piece.",
    color: NEUTRAL.stroke,
    fixes: [
      {
        id: "one-server",
        name: "Client · server · database",
        summary: "One request, one round trip, one thing to lose.",
        build: oneServer,
      },
    ],
  },
  {
    id: "traffic",
    symptom: "More traffic than one server can take",
    detail: "Requests queue, CPU pins, and a restart drops everyone at once.",
    color: "#8C4FFF",
    fixes: [
      {
        id: "load-balancer",
        name: "Load balancer",
        summary: "Spread requests over identical, stateless servers.",
        build: loadBalancer,
      },
      {
        id: "scale-out",
        name: "Scale out, not up",
        summary: "Track load with more servers, not a bigger one.",
        build: scaleOut,
      },
      {
        id: "stateless",
        name: "Stateless servers",
        summary: "Move session state to a shared store so any server will do.",
        build: statelessServers,
      },
    ],
  },
  {
    id: "slow-reads",
    symptom: "Reads are slow",
    detail: "The same expensive queries, over and over, against a growing table.",
    color: "#C925D1",
    fixes: [
      {
        id: "index",
        name: "Index",
        summary: "Let the database find the rows instead of scanning for them.",
        build: indexes,
      },
      {
        id: "cache",
        name: "Cache",
        summary: "Keep the answer next to the app, with a TTL you chose on purpose.",
        build: caching,
      },
      {
        id: "replicas",
        name: "Read replicas",
        summary: "Copy the data; writes to the primary, reads from the copies.",
        build: readReplicas,
      },
    ],
  },
  {
    id: "data-size",
    symptom: "The data has outgrown one database",
    detail: "Disk, write throughput or a single table is now the ceiling.",
    color: "#7AA116",
    fixes: [
      {
        id: "shards",
        name: "Shards",
        summary: "Split the rows by key so each server owns a slice.",
        build: sharding,
      },
      {
        id: "object-storage",
        name: "Object storage & CDN",
        summary: "Keep big files out of the database and serve them from the edge.",
        build: objectStorage,
      },
    ],
  },
  {
    id: "slow-work",
    symptom: "Work too slow to do inside the request",
    detail: "Emails, PDFs, thumbnails, third-party calls — all on the user's clock.",
    color: "#E7157B",
    fixes: [
      {
        id: "queue",
        name: "Message queue",
        summary: "Accept the request now, let a worker do the job after.",
        build: messageQueue,
      },
      {
        id: "dlq",
        name: "Dead-letter queue",
        summary: "Park what keeps failing, and alert on it.",
        build: deadLetters,
      },
    ],
  },
  {
    id: "duplicates",
    symptom: "Retries create duplicates",
    detail: "Two charges, two emails, two rows — from one user action.",
    color: "#ED7100",
    fixes: [
      {
        id: "idempotency",
        name: "Idempotency key",
        summary: "The same key twice writes once and returns the first answer.",
        build: idempotency,
      },
      {
        id: "outbox",
        name: "Transactional outbox",
        summary: "Write the row and the event in one transaction, publish after.",
        build: outbox,
      },
    ],
  },
  {
    id: "abuse",
    symptom: "One caller floods the system",
    detail: "A runaway script or a scraper takes the service down for everyone else.",
    color: "#DD344C",
    fixes: [
      {
        id: "rate-limit",
        name: "Rate limiting",
        summary: "A token bucket per caller, and 429 for the rest.",
        build: rateLimiting,
      },
    ],
  },
  {
    id: "failure",
    symptom: "A dependency breaks and takes you with it",
    detail: "One slow service becomes one slow everything, then an outage.",
    color: "#4D27AA",
    fixes: [
      {
        id: "timeouts",
        name: "Timeouts & backoff",
        summary: "Give up early, retry slower, and add jitter.",
        build: timeouts,
      },
      {
        id: "breaker",
        name: "Circuit breaker",
        summary: "Stop calling a broken dependency until it proves it is back.",
        build: circuitBreaker,
      },
      {
        id: "monitoring",
        name: "Monitoring & alerts",
        summary: "Latency, traffic, errors, saturation — and a page that means it.",
        build: monitoring,
      },
    ],
  },
];
