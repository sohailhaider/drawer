"use client";

import { memo } from "react";
import { Icon } from "./Icon";

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  hasSelection: boolean;
  onExportPng: () => void;
  onExportJson: () => void;
  onImport: () => void;
  onClear: () => void;
  onHelp: () => void;
  onTemplates: () => void;
}

export const TopBar = memo(function TopBar(p: Props) {
  return (
    <>
      <div className="card topbar-left">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-label">Drawer</span>
        </span>
        <span className="divider" aria-hidden="true" />
        <button
          type="button"
          className="btn"
          onClick={p.onUndo}
          disabled={!p.canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Icon name="undo" />
        </button>
        <button
          type="button"
          className="btn"
          onClick={p.onRedo}
          disabled={!p.canRedo}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
        >
          <Icon name="redo" />
        </button>
        <span className="divider" aria-hidden="true" />
        <button type="button" className="btn labelled" onClick={p.onTemplates}>
          <Icon name="template" />
          <span>Templates</span>
        </button>
      </div>

      <div className="card topbar-right">
        <button
          type="button"
          className={`btn${p.showGrid ? " active" : ""}`}
          onClick={p.onToggleGrid}
          title="Toggle dot grid"
          aria-label="Toggle dot grid"
          aria-pressed={p.showGrid}
        >
          <Icon name="grid" />
        </button>
        <span className="divider" aria-hidden="true" />
        <button
          type="button"
          className="btn"
          onClick={p.onExportPng}
          title={p.hasSelection ? "Export selection as PNG" : "Export board as PNG"}
          aria-label="Export PNG"
        >
          <Icon name="image" />
        </button>
        <button
          type="button"
          className="btn"
          onClick={p.onExportJson}
          title="Save board file (.json)"
          aria-label="Save board file"
        >
          <Icon name="download" />
        </button>
        <button
          type="button"
          className="btn"
          onClick={p.onImport}
          title="Open board file (.json)"
          aria-label="Open board file"
        >
          <Icon name="upload" />
        </button>
        <span className="divider" aria-hidden="true" />
        <button
          type="button"
          className="btn danger"
          onClick={p.onClear}
          title="Clear board"
          aria-label="Clear board"
        >
          <Icon name="trash" />
        </button>
        <button
          type="button"
          className="btn"
          onClick={p.onHelp}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
        >
          <Icon name="keyboard" />
        </button>
      </div>
    </>
  );
});
