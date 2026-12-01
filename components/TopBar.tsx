"use client";

import { memo, useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";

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
  simulating: boolean;
  onSimulate: () => void;
}

export const TopBar = memo(function TopBar(p: Props) {
  // Narrow screens have no room for six file buttons, so they collapse behind
  // this one. The same handlers drive both, and CSS picks which is visible.
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMore(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more]);

  const items: {
    icon: IconName;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }[] = [
    {
      icon: "image",
      label: p.hasSelection ? "Export selection as PNG" : "Export board as PNG",
      onClick: p.onExportPng,
    },
    { icon: "download", label: "Save board file", onClick: p.onExportJson },
    { icon: "upload", label: "Open board file", onClick: p.onImport },
    { icon: "keyboard", label: "Shortcuts & gestures", onClick: p.onHelp },
    { icon: "trash", label: "Clear board", onClick: p.onClear, danger: true },
  ];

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
        <button
          type="button"
          className="btn labelled"
          onClick={p.onTemplates}
          title="Templates"
          aria-label="Templates"
        >
          <Icon name="template" />
          <span>Templates</span>
        </button>
        <button
          type="button"
          className={`btn labelled${p.simulating ? " active" : ""}`}
          onClick={p.onSimulate}
          title="Run traffic through the diagram"
          aria-label="Simulate"
          aria-pressed={p.simulating}
        >
          <Icon name="pulse" />
          <span>Simulate</span>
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
        <span className="divider wide-only" aria-hidden="true" />
        <div className="topbar-actions">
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
        <button
          type="button"
          className="btn narrow-only"
          onClick={() => setMore((v) => !v)}
          title="More actions"
          aria-label="More actions"
          aria-expanded={more}
        >
          <Icon name="more" />
        </button>
      </div>

      {more && (
        <>
          <div
            className="menu-catcher"
            onClick={() => setMore(false)}
            role="presentation"
          />
          <div className="card menu topbar-sheet" role="menu">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={item.danger ? "danger" : undefined}
                onClick={() => {
                  setMore(false);
                  item.onClick();
                }}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
});
