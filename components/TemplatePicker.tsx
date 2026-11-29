"use client";

import { useMemo, useState } from "react";
import { renderToCanvas } from "@/lib/render";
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

type Tab = TemplateCategory | "aws";

const TABS: { id: Tab; label: string }[] = [
  { id: "system", label: "System design" },
  { id: "lld", label: "Low-level design" },
  { id: "aws", label: "AWS services" },
];

/** Thumbnails are the real renderer, so a preview can never drift from output. */
const previewCache = new Map<string, string>();
function preview(id: string, build: () => Element[]): string {
  let url = previewCache.get(id);
  if (!url) {
    url = renderToCanvas(build(), 1.4, 26, "#ffffff").toDataURL("image/png");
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
  const [tab, setTab] = useState<Tab>("system");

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
            <p>
              {tab === "aws"
                ? "Drop a labelled service node onto the board."
                : "Drop a starting diagram onto the board, then edit it like anything else."}
            </p>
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
          {tab === "aws" ? (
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
