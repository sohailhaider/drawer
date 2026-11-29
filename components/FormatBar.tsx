"use client";

import { STROKE_COLORS } from "@/lib/board";
import { isLabelled } from "@/lib/render";
import type { Align, Element } from "@/lib/types";
import { Icon } from "./Icon";

export interface TextFormat {
  fontSize: number;
  bold: boolean;
  align: Align;
  color: string;
}

const MIN_SIZE = 8;
const MAX_SIZE = 144;
const ALIGNMENTS: { value: Align; label: string }[] = [
  { value: "left", label: "Align left" },
  { value: "center", label: "Align centre" },
  { value: "right", label: "Align right" },
];

/** Reads the text formatting off whichever element is being edited. */
export function formatOf(el: Element): TextFormat {
  if (isLabelled(el)) {
    return {
      fontSize: el.labelSize ?? 14,
      bold: el.bold ?? false,
      align: el.align ?? "center",
      color: el.labelColor ?? "#1f2328",
    };
  }
  if (el.type === "text" || el.type === "note") {
    return {
      fontSize: el.fontSize,
      bold: el.bold ?? false,
      align: el.align ?? "left",
      color: el.stroke,
    };
  }
  return { fontSize: 14, bold: false, align: "left", color: "#1f2328" };
}

export function clampFontSize(size: number): number {
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size)));
}

/**
 * Floating toolbar pinned above the element being edited. Buttons use
 * onMouseDown + preventDefault so the textarea never loses focus — a blur
 * would commit the edit and close the bar out from under the click.
 */
export function FormatBar({
  format,
  left,
  top,
  onChange,
}: {
  format: TextFormat;
  left: number;
  top: number;
  onChange: (patch: Partial<TextFormat>) => void;
}) {
  const hold = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div
      className="card formatbar"
      style={{ left, top }}
      role="toolbar"
      aria-label="Text formatting"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="stepper">
        <button
          type="button"
          className="btn tiny"
          onMouseDown={hold(() => onChange({ fontSize: clampFontSize(format.fontSize - 2) }))}
          title="Smaller"
          aria-label="Smaller text"
        >
          <Icon name="minus" size={15} />
        </button>
        <span className="stepper-value">{Math.round(format.fontSize)}</span>
        <button
          type="button"
          className="btn tiny"
          onMouseDown={hold(() => onChange({ fontSize: clampFontSize(format.fontSize + 2) }))}
          title="Bigger"
          aria-label="Bigger text"
        >
          <Icon name="plus" size={15} />
        </button>
      </div>

      <span className="divider" aria-hidden="true" />

      <button
        type="button"
        className={`btn bold${format.bold ? " active" : ""}`}
        onMouseDown={hold(() => onChange({ bold: !format.bold }))}
        title="Bold"
        aria-label="Bold"
        aria-pressed={format.bold}
      >
        B
      </button>

      <span className="divider" aria-hidden="true" />

      {ALIGNMENTS.map((a) => (
        <button
          key={a.value}
          type="button"
          className={`btn${format.align === a.value ? " active" : ""}`}
          onMouseDown={hold(() => onChange({ align: a.value }))}
          title={a.label}
          aria-label={a.label}
          aria-pressed={format.align === a.value}
        >
          <Icon name={`align-${a.value}` as "align-left"} size={17} />
        </button>
      ))}

      <span className="divider" aria-hidden="true" />

      <div className="format-colors">
        {STROKE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`color-dot${format.color === c ? " active" : ""}`}
            style={{ background: c }}
            onMouseDown={hold(() => onChange({ color: c }))}
            title={`Text colour ${c}`}
            aria-label={`Text colour ${c}`}
            aria-pressed={format.color === c}
          />
        ))}
      </div>
    </div>
  );
}
