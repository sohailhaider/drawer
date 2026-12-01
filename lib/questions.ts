/**
 * "Ask yourself" — the questions worth answering before, and while, you draw,
 * each with the answers people usually land on.
 *
 * Every question drops onto the board as a sticky note, so the board keeps the
 * reasoning next to the diagram instead of only the boxes.
 */

import { uid } from "./geometry";
import type { Element, NoteElement } from "./types";

export interface Question {
  id: string;
  /** Asked the way you would ask it out loud. */
  question: string;
  /** What the answer usually sounds like, including the rules of thumb. */
  answers: string[];
}

export interface QuestionGroup {
  id: string;
  label: string;
  hint: string;
  /** Heading dot. */
  color: string;
  /** Sticky colour for the notes this group inserts. */
  paper: string;
  questions: Question[];
}

export const QUESTIONS: QuestionGroup[] = [
  {
    id: "scope",
    label: "Before you draw",
    hint: "Numbers first. Most design arguments are really arguments about scale.",
    color: "#2f6fed",
    paper: "#cfe8ff",
    questions: [
      {
        id: "what",
        question: "What exactly are we building?",
        answers: [
          "Name the two or three flows you will actually design",
          "Say out loud what is out of scope",
          "Agree on that before optimising anything",
        ],
      },
      {
        id: "who",
        question: "Who uses it, and how many of them?",
        answers: [
          "Daily actives and peak concurrent — not \"millions of users\"",
          "The peak hour is usually 2–5× the average one",
          "Design for 10× today, not for 1000×",
        ],
      },
      {
        id: "rps",
        question: "How many requests a second?",
        answers: [
          "daily actives × actions per day ÷ 86 400 = average",
          "1 M users × 10 actions ≈ 115/s average, ~500/s at peak",
          "One ordinary server handles a few hundred simple ones",
        ],
      },
      {
        id: "data",
        question: "How much data, and how fast does it grow?",
        answers: [
          "rows per day × bytes per row × how long you keep them",
          "1 KB × 10 M a day ≈ 10 GB a day ≈ 3.6 TB a year",
          "Under a terabyte and growing slowly? One database still fits",
        ],
      },
      {
        id: "ratio",
        question: "Read-heavy or write-heavy?",
        answers: [
          "Reads far ahead: cache, indexes, read replicas",
          "Writes far ahead: queue, batch, shard",
          "Get the ratio before you pick either one",
        ],
      },
    ],
  },
  {
    id: "targets",
    label: "What good looks like",
    hint: "Say the number you are designing to, so you can tell when you have hit it.",
    color: "#01A88D",
    paper: "#d3f2dd",
    questions: [
      {
        id: "latency",
        question: "What is the latency budget?",
        answers: [
          "Quote p99, not the average — the average hides the pain",
          "100 ms feels instant, 1 s breaks flow, 10 s loses the user",
          "Split it per hop: 300 ms over five calls is 60 ms each",
        ],
      },
      {
        id: "uptime",
        question: "What has to stay up, and how far up?",
        answers: [
          "99.9% is 43 minutes a month; 99.99% is 4 minutes",
          "Every extra nine is redundancy you must build and test",
          "Name the part you could live without for an hour",
        ],
      },
      {
        id: "staleness",
        question: "How stale is this allowed to be?",
        answers: [
          "Seconds? Minutes? That answer is your cache TTL",
          "Replica lag and cache TTL are the same question twice",
          "Money, permissions and counters usually need the primary",
        ],
      },
    ],
  },
  {
    id: "failure",
    label: "When it breaks",
    hint: "Everything here fails eventually. Decide now what that looks like.",
    color: "#DD344C",
    paper: "#ffd0cf",
    questions: [
      {
        id: "tenx",
        question: "What breaks first at 10×?",
        answers: [
          "Name the piece — it is usually the database",
          "Then name the next one, after that is fixed",
          "Say what you would watch to see it coming",
        ],
      },
      {
        id: "dependency",
        question: "What happens when a dependency is down?",
        answers: [
          "Fail fast, queue it for later, or serve something stale",
          "Which parts still work? That is your degraded mode",
          "Timeouts, backoff and a circuit breaker make it survivable",
        ],
      },
      {
        id: "exactly-once",
        question: "What must never be lost or counted twice?",
        answers: [
          "Payments, orders, votes: an idempotency key per request",
          "At-least-once delivery means duplicates will arrive",
          "Write the row and its event in one transaction",
        ],
      },
      {
        id: "recovery",
        question: "How do we get the data back?",
        answers: [
          "Backups you have actually restored, not backups you have",
          "How much work may be lost, and how long until you are back?",
          "A delete bug reaches the replicas just as fast as a write",
        ],
      },
    ],
  },
  {
    id: "access",
    label: "Who is asking",
    hint: "Most outages that are not capacity are someone doing something they could.",
    color: "#8C4FFF",
    paper: "#e8dcff",
    questions: [
      {
        id: "authz",
        question: "Who may do this, and how often?",
        answers: [
          "Authenticate at the edge, authorise next to the data",
          "Limit per user or per key, not per IP alone",
          "Quotas for partners, 429 and Retry-After for the rest",
        ],
      },
      {
        id: "audit",
        question: "Will we know who did what?",
        answers: [
          "Log the actor, the action and the id — not the payload",
          "You will want this the first time something goes wrong",
          "Keep personal data out of logs and URLs",
        ],
      },
    ],
  },
];

/* --------------------------------- notes --------------------------------- */

const NOTE_W = 268;
const NOTE_FONT = 13;
const NOTE_PAD = 14;

/**
 * Rough line count for the note text, so the sticky is born the right size.
 * The first paragraph is the heading, and bold text runs a little wider.
 */
function heightFor(text: string): number {
  const width = NOTE_W - NOTE_PAD * 2;
  let lines = 0;
  text.split("\n").forEach((paragraph, i) => {
    const perLine = Math.floor(width / (NOTE_FONT * (i === 0 ? 0.61 : 0.56)));
    lines += Math.max(1, Math.ceil(paragraph.length / perLine));
  });
  return Math.round(NOTE_PAD * 2 + lines * NOTE_FONT * 1.35 + 6);
}

export function questionNote(
  q: Question,
  paper: string,
  x = 0,
  y = 0,
): NoteElement {
  const text = [q.question, "", ...q.answers.map((a) => `· ${a}`)].join("\n");
  return {
    id: uid(),
    type: "note",
    x,
    y,
    w: NOTE_W,
    h: heightFor(text),
    stroke: "#1f2328",
    fill: paper,
    strokeWidth: 1,
    opacity: 1,
    dash: "solid",
    text,
    fontSize: NOTE_FONT,
    titleBold: true,
  };
}

/** Every question in a group, laid out as a row of stickies. */
export function groupNotes(group: QuestionGroup): Element[] {
  return group.questions.map((q, i) =>
    questionNote(q, group.paper, i * (NOTE_W + 22), 0),
  );
}
