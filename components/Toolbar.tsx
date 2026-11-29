"use client";

import { memo } from "react";
import { Icon, type IconName } from "./Icon";
import type { Tool } from "@/lib/types";

const GROUPS: { tool: Tool; icon: IconName; label: string; key: string }[][] = [
  [
    { tool: "select", icon: "select", label: "Select", key: "V" },
    { tool: "pan", icon: "pan", label: "Pan", key: "H" },
  ],
  [
    { tool: "pen", icon: "pen", label: "Pen", key: "P" },
    { tool: "eraser", icon: "eraser", label: "Eraser", key: "E" },
  ],
  [
    { tool: "rect", icon: "rect", label: "Rectangle", key: "R" },
    { tool: "ellipse", icon: "ellipse", label: "Ellipse", key: "O" },
    { tool: "diamond", icon: "diamond", label: "Diamond", key: "D" },
    { tool: "line", icon: "line", label: "Line", key: "L" },
    { tool: "arrow", icon: "arrow", label: "Arrow", key: "A" },
  ],
  [
    { tool: "text", icon: "text", label: "Text", key: "T" },
    { tool: "note", icon: "note", label: "Sticky note", key: "N" },
  ],
];

export const Toolbar = memo(function Toolbar({
  tool,
  onPick,
}: {
  tool: Tool;
  onPick: (t: Tool) => void;
}) {
  return (
    <div className="card toolbar" role="toolbar" aria-label="Drawing tools">
      {GROUPS.map((group, i) => (
        <div className="toolbar-group" key={i}>
          {i > 0 && <span className="divider" aria-hidden="true" />}
          {group.map((item) => (
            <button
              key={item.tool}
              type="button"
              className={`btn${tool === item.tool ? " active" : ""}`}
              onClick={() => onPick(item.tool)}
              title={`${item.label} (${item.key})`}
              aria-label={item.label}
              aria-pressed={tool === item.tool}
            >
              <Icon name={item.icon} />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
});
