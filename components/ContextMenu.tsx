"use client";

import { useEffect, useRef } from "react";
import { isLabelled } from "@/lib/render";
import type { Element, ElementType } from "@/lib/types";
import { Icon, type IconName } from "./Icon";

export type MenuAction =
  | "edit"
  | "duplicate"
  | "front"
  | "back"
  | "delete"
  | "paste"
  | "selectAll"
  | "templates";

const QUICK_SHAPES: { type: ElementType; icon: IconName; label: string }[] = [
  { type: "rect", icon: "rect", label: "Rectangle" },
  { type: "ellipse", icon: "ellipse", label: "Ellipse" },
  { type: "diamond", icon: "diamond", label: "Diamond" },
  { type: "note", icon: "note", label: "Sticky note" },
  { type: "text", icon: "text", label: "Text" },
];

export function ContextMenu({
  x,
  y,
  target,
  canPaste,
  onShape,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  target: Element | null;
  canPaste: boolean;
  onShape: (type: ElementType) => void;
  onAction: (action: MenuAction) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Keep the menu on screen when opened near an edge.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const overflowX = rect.right - window.innerWidth + 10;
    const overflowY = rect.bottom - window.innerHeight + 10;
    if (overflowX > 0) node.style.left = `${x - overflowX}px`;
    if (overflowY > 0) node.style.top = `${y - overflowY}px`;
  }, [x, y]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const editable =
    target && (target.type === "text" || target.type === "note" || isLabelled(target));

  return (
    <>
      <div className="menu-catcher" onPointerDown={onClose} onContextMenu={(e) => e.preventDefault()} />
      <div
        ref={ref}
        className="card menu"
        style={{ left: x, top: y }}
        role="menu"
        onContextMenu={(e) => e.preventDefault()}
      >
        {target ? (
          <>
            {editable && (
              <button type="button" role="menuitem" onClick={() => onAction("edit")}>
                <span>{isLabelled(target) ? "Edit label" : "Edit text"}</span>
                <kbd>Enter</kbd>
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => onAction("duplicate")}>
              <span>Duplicate</span>
              <kbd>Ctrl D</kbd>
            </button>
            <button type="button" role="menuitem" onClick={() => onAction("front")}>
              <span>Bring to front</span>
            </button>
            <button type="button" role="menuitem" onClick={() => onAction("back")}>
              <span>Send to back</span>
            </button>
            <span className="menu-rule" />
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={() => onAction("delete")}
            >
              <span>Delete</span>
              <kbd>Del</kbd>
            </button>
          </>
        ) : (
          <>
            <div className="menu-shapes">
              {QUICK_SHAPES.map((s) => (
                <button
                  key={s.type}
                  type="button"
                  className="btn"
                  onClick={() => onShape(s.type)}
                  title={s.label}
                  aria-label={s.label}
                >
                  <Icon name={s.icon} />
                </button>
              ))}
            </div>
            <span className="menu-rule" />
            <button type="button" role="menuitem" onClick={() => onAction("templates")}>
              <span>Templates…</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canPaste}
              onClick={() => onAction("paste")}
            >
              <span>Paste here</span>
              <kbd>Ctrl V</kbd>
            </button>
            <button type="button" role="menuitem" onClick={() => onAction("selectAll")}>
              <span>Select all</span>
              <kbd>Ctrl A</kbd>
            </button>
          </>
        )}
      </div>
    </>
  );
}
