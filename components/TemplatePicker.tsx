"use client";

import { useMemo, useState } from "react";
import { PLAYBOOK } from "@/lib/playbook";
import { QUESTIONS, groupNotes, questionNote } from "@/lib/questions";
import { renderToCanvas } from "@/lib/render";
import { STENCIL_GROUPS, iconNode } from "@/lib/stencils";
import {
  AWS_CATEGORIES,
  AWS_SERVICES,
  TEMPLATES,
  serviceNode,
  type AwsCategory,
  type TemplateCategory,
} from "@/lib/templates";
import type { Element } from "@/lib/types";
import { Icon } from "./Icon";

type Tab = TemplateCategory | "icons" | "playbook" | "ask" | "aws";

const TABS: { id: Tab; label: string }[] = [
  { id: "icons", label: "Shapes" },
  { id: "playbook", label: "Playbook" },
  { id: "ask", label: "Ask yourself" },
  { id: "system", label: "System design" },
  { id: "lld", label: "Low-level design" },
  { id: "aws", label: "AWS services" },
];

const BLURB: Record<Tab, string> = {
  icons: "Click a shape to drop it on the board — it is a normal node with a glyph.",
  playbook:
    "Start from the problem you have. Each fix drops a small diagram of it onto the board.",
  ask: "The questions worth answering before you draw, and what the answers usually are.",
  system: "Drop a starting diagram onto the board, then edit it like anything else.",
  lld: "Drop a starting diagram onto the board, then edit it like anything else.",
  aws: "Drop a labelled service node onto the board.",
};

/** Thumbnails are the real renderer, so a preview can never drift from output. */
const previewCache = new Map<string, string>();
function preview(id: string, build: () => Element[], padding = 26): string {
  let url = previewCache.get(id);
  if (!url) {
    url = renderToCanvas(build(), 1.4, padding, "#ffffff").toDataURL("image/png");
    previewCache.set(id, url);
  }
  return url;
}

export function TemplatePicker({
  onInsert,
  onClose,
}: {
  onInsert: (elements: Element[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("icons");

  const grouped = useMemo(() => {
    const map = new Map<AwsCategory, typeof AWS_SERVICES>();
    for (const service of AWS_SERVICES) {
      const list = map.get(service.category) ?? [];
      list.push(service);
      map.set(service.category, list);
    }
    return [...map.entries()];
  }, []);

  const templates = TEMPLATES.filter((t) => t.category === tab);

  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div
        className="card picker"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Templates"
        aria-modal="true"
      >
        <header>
          <div>
            <h2>Templates</h2>
            <p>{BLURB[tab]}</p>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>

        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab${tab === t.id ? " active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="picker-body">
          {tab === "ask" ? (
            <div className="playbook">
              {QUESTIONS.map((group) => (
                <section key={group.id}>
                  <h3>
                    <span className="dot" style={{ background: group.color }} />
                    {group.label}
                    <button
                      type="button"
                      className="ask-all"
                      onClick={() => onInsert(groupNotes(group))}
                    >
                      <Icon name="note" size={14} />
                      Add all {group.questions.length}
                    </button>
                  </h3>
                  <p className="problem-detail">{group.hint}</p>
                  <div className="ask-grid">
                    {group.questions.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        className="ask-card"
                        onClick={() => onInsert([questionNote(q, group.paper)])}
                        title="Add as a sticky note"
                      >
                        <strong>{q.question}</strong>
                        <ul>
                          {q.answers.map((answer) => (
                            <li key={answer}>{answer}</li>
                          ))}
                        </ul>
                        <span className="ask-add">
                          <Icon name="plus" size={13} />
                          Add as a note
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <p className="picker-hint">
                They are prompts, not a script — the answers are the ones people land
                on most often, not the only ones that are right.
              </p>
            </div>
          ) : tab === "playbook" ? (
            <div className="playbook">
              {PLAYBOOK.map((problem) => (
                <section key={problem.id}>
                  <h3>
                    <span className="dot" style={{ background: problem.color }} />
                    {problem.symptom}
                  </h3>
                  <p className="problem-detail">{problem.detail}</p>
                  <div className="template-grid">
                    {problem.fixes.map((fix) => (
                      <button
                        key={fix.id}
                        type="button"
                        className="template-card"
                        onClick={() => onInsert(fix.build())}
                      >
                        <span className="thumb">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={preview(`fix:${fix.id}`, fix.build)} alt="" />
                        </span>
                        <strong>{fix.name}</strong>
                        <span className="desc">{fix.summary}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <p className="picker-hint">
                Nothing here is a rule — they are the usual answers, with the usual
                trade-offs written next to them.
              </p>
            </div>
          ) : tab === "icons" ? (
            <div className="aws-groups">
              {STENCIL_GROUPS.map((group) => (
                <section key={group.label}>
                  <h3>
                    <span className="dot" style={{ background: group.color }} />
                    {group.label}
                  </h3>
                  <div className="stencil-grid">
                    {group.items.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        className="stencil-card"
                        onClick={() => onInsert([iconNode(item, 0, 0)])}
                        title={`Add ${item.name}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview(
                            `stencil:${item.name}`,
                            () => [iconNode(item, 0, 0)],
                            12,
                          )}
                          alt={item.name}
                        />
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <p className="picker-hint">
                Each one is an ordinary shape — double-click to rename it, drag to move
                it, and draw arrows between them.
              </p>
            </div>
          ) : tab === "aws" ? (
            <div className="aws-groups">
              {grouped.map(([category, services]) => {
                const meta = AWS_CATEGORIES[category];
                return (
                  <section key={category}>
                    <h3>
                      <span className="dot" style={{ background: meta.color }} />
                      {meta.label}
                    </h3>
                    <div className="aws-grid">
                      {services.map((service) => (
                        <button
                          key={service.name}
                          type="button"
                          className="aws-chip"
                          style={{
                            borderColor: meta.color,
                            background: meta.tint,
                          }}
                          onClick={() => onInsert([serviceNode(service, 0, 0)])}
                          title={`Add ${service.name}`}
                        >
                          {service.name}
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
              <p className="picker-hint">
                Each node is a normal shape — double-click to rename it, drag to move it,
                and draw arrows between them.
              </p>
            </div>
          ) : (
            <div className="template-grid">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="template-card"
                  onClick={() => onInsert(t.build())}
                >
                  <span className="thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview(t.id, t.build)} alt="" />
                  </span>
                  <strong>{t.name}</strong>
                  <span className="desc">{t.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
