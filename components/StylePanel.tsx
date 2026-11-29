"use client";

import { memo } from "react";
import {
  FILL_COLORS,
  FONT_SIZES,
  NOTE_COLORS,
  STROKE_COLORS,
  STROKE_WIDTHS,
} from "@/lib/board";
import type { Dash, Element, ElementType, Style, Tool } from "@/lib/types";
import { Icon } from "./Icon";

interface Props {
  style: Style;
  tool: Tool;
  selection: Element[];
  onChange: (patch: Partial<Style>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onReorder: (dir: "front" | "back") => void;
}

const DASHES: { value: Dash; label: string; pattern: string }[] = [
  { value: "solid", label: "Solid", pattern: "" },
  { value: "dashed", label: "Dashed", pattern: "5 4" },
  { value: "dotted", label: "Dotted", pattern: "1 4" },
];

const FILLABLE: ElementType[] = ["rect", "ellipse", "diamond", "note"];
const STROKEABLE: ElementType[] = [
  "rect",
  "ellipse",
  "diamond",
  "line",
  "arrow",
  "pen",
];

function Swatch({
  color,
  active,
  onClick,
  title,
}: {
  color: string;
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  const transparent = color === "transparent";
  return (
    <button
      type="button"
      className={`swatch${active ? " active" : ""}${transparent ? " none" : ""}`}
      style={transparent ? undefined : { background: color }}
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
    />
  );
}

export const StylePanel = memo(function StylePanel({
  style,
  tool,
  selection,
  onChange,
  onDelete,
  onDuplicate,
  onReorder,
}: Props) {
  const types: ElementType[] =
    selection.length > 0
      ? Array.from(new Set(selection.map((el) => el.type)))
      : tool !== "select" && tool !== "pan" && tool !== "eraser"
        ? [tool as ElementType]
        : [];

  if (types.length === 0) return null;

  const first = selection[0];
  const has = (list: ElementType[]) => types.some((t) => list.includes(t));
  const onlyNotes = types.every((t) => t === "note");
  const showStroke = has(STROKEABLE) || types.includes("text");
  const showFill = has(FILLABLE);
  const showLine = has(STROKEABLE);
  const labelled = selection.filter(
    (el) =>
      (el.type === "rect" || el.type === "ellipse" || el.type === "diamond") &&
      el.label,
  );
  const showFont = has(["text", "note"]) || labelled.length > 0;

  const strokeValue = first && first.type !== "note" ? first.stroke : style.stroke;
  const fillValue = first ? first.fill : style.fill;
  const widthValue = first ? first.strokeWidth : style.strokeWidth;
  const dashValue = first ? first.dash : style.dash;
  const opacityValue = first ? first.opacity : style.opacity;
  const fontValue =
    first && (first.type === "text" || first.type === "note")
      ? first.fontSize
      : labelled.length > 0
        ? (labelled[0] as { labelSize?: number }).labelSize ?? 14
        : style.fontSize;

  return (
    <aside className="card panel" aria-label="Style options">
      {showStroke && !onlyNotes && (
        <section>
          <h2>Stroke</h2>
          <div className="swatches">
            {STROKE_COLORS.map((c) => (
              <Swatch
                key={c}
                color={c}
                title={c}
                active={strokeValue === c}
                onClick={() => onChange({ stroke: c })}
              />
            ))}
          </div>
        </section>
      )}

      {showFill && (
        <section>
          <h2>{onlyNotes ? "Note colour" : "Fill"}</h2>
          <div className="swatches">
            {(onlyNotes ? NOTE_COLORS : FILL_COLORS).map((c) => (
              <Swatch
                key={c}
                color={c}
                title={c === "transparent" ? "No fill" : c}
                active={fillValue === c}
                onClick={() => onChange({ fill: c })}
              />
            ))}
          </div>
        </section>
      )}

      {showLine && (
        <section>
          <h2>Stroke width</h2>
          <div className="row">
            {STROKE_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className={`chip${widthValue === w ? " active" : ""}`}
                onClick={() => onChange({ strokeWidth: w })}
                title={`${w}px`}
                aria-pressed={widthValue === w}
              >
                <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">
                  <path
                    d="M3 7h20"
                    stroke="currentColor"
                    strokeWidth={w}
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            ))}
          </div>
        </section>
      )}

      {showLine && (
        <section>
          <h2>Line style</h2>
          <div className="row">
            {DASHES.map((d) => (
              <button
                key={d.value}
                type="button"
                className={`chip${dashValue === d.value ? " active" : ""}`}
                onClick={() => onChange({ dash: d.value })}
                title={d.label}
                aria-pressed={dashValue === d.value}
              >
                <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">
                  <path
                    d="M3 7h20"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeDasharray={d.pattern || undefined}
                  />
                </svg>
              </button>
            ))}
          </div>
        </section>
      )}

      {showFont && (
        <section>
          <h2>Text size</h2>
          <div className="row">
            {FONT_SIZES.map((s, i) => (
              <button
                key={s}
                type="button"
                className={`chip${fontValue === s ? " active" : ""}`}
                onClick={() => onChange({ fontSize: s })}
                title={`${s}px`}
                aria-pressed={fontValue === s}
              >
                <span style={{ fontSize: 10 + i * 3, fontWeight: 600 }}>A</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>Opacity</h2>
        <input
          className="slider"
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={opacityValue}
          onChange={(e) => onChange({ opacity: Number(e.target.value) })}
          aria-label="Opacity"
        />
      </section>

      {selection.length > 0 && (
        <section className="actions">
          <h2>
            {selection.length === 1 ? "Selected item" : `${selection.length} items`}
          </h2>
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => onReorder("front")}
              title="Bring to front"
              aria-label="Bring to front"
            >
              <Icon name="front" />
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onReorder("back")}
              title="Send to back"
              aria-label="Send to back"
            >
              <Icon name="back" />
            </button>
            <button
              type="button"
              className="btn"
              onClick={onDuplicate}
              title="Duplicate (Ctrl+D)"
              aria-label="Duplicate"
            >
              <Icon name="copy" />
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={onDelete}
              title="Delete (Del)"
              aria-label="Delete"
            >
              <Icon name="trash" />
            </button>
          </div>
        </section>
      )}
    </aside>
  );
});
