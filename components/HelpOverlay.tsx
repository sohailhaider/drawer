"use client";

import { Icon } from "./Icon";

const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Tools",
    items: [
      ["Select", "V"],
      ["Pan", "H or hold Space"],
      ["Pen", "P"],
      ["Eraser", "E"],
      ["Rectangle / Ellipse / Diamond", "R / O / D"],
      ["Line / Arrow", "L / A"],
      ["Text / Sticky note", "T / N"],
    ],
  },
  {
    title: "Canvas",
    items: [
      ["Pan", "Scroll, Space + drag, middle-drag"],
      ["Zoom", "Ctrl + scroll, or pinch"],
      ["Zoom in / out", "Ctrl + = / Ctrl + -"],
      ["Reset zoom to 100%", "Ctrl + 0"],
      ["Add text anywhere", "Double-click empty canvas"],
    ],
  },
  {
    title: "Diagramming",
    items: [
      ["Connect two shapes", "Drag from a blue dot"],
      ["Show the dots", "Hover or select a shape"],
      ["Label a shape", "Double-click it"],
      ["Re-attach an arrow end", "Drag it onto another shape"],
      ["Detach an arrow end", "Drag it to empty canvas"],
      ["Align to nearby shapes", "Drag — guides snap"],
      ["Ignore the guides", "Hold Alt while dragging"],
      ["Quick shapes menu", "Right-click, or long press"],
      ["Shape actions", "Right-click, or long press"],
      ["Format text", "Bar appears while typing"],
      ["Start from a template", "Templates, top left"],
      ["Find a fix for a problem", "Templates → Playbook"],
      ["Questions to ask yourself", "Templates → Ask yourself"],
      ["Run traffic through it", "Simulate, top left"],
    ],
  },
  {
    title: "Editing",
    items: [
      ["Undo / Redo", "Ctrl+Z / Ctrl+Shift+Z"],
      ["Select all", "Ctrl+A"],
      ["Copy / Paste", "Ctrl+C / Ctrl+V"],
      ["Duplicate", "Ctrl+D"],
      ["Delete selection", "Delete"],
      ["Nudge / big nudge", "Arrows / Shift+Arrows"],
      ["Edit text, note or label", "Double-click, or Enter"],
      ["Constrain (square, 15° angles)", "Hold Shift"],
      ["Multi-select", "Drag on empty canvas, or Shift+click"],
    ],
  },
  {
    title: "Touch",
    items: [
      ["Zoom", "Pinch with two fingers"],
      ["Pan", "Drag with two fingers"],
      ["Draw, select, drag", "One finger"],
      ["Edit text, note or label", "Double tap"],
      ["Shape menu", "Press and hold"],
    ],
  },
];

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div
        className="card help"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Shortcuts and gestures"
        aria-modal="true"
      >
        <header>
          <h2>Shortcuts &amp; gestures</h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="help-grid">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h3>{s.title}</h3>
              <dl>
                {s.items.map(([label, keys]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <kbd>{keys}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <footer>
          <span>
            Your board saves itself in this browser. Use the download button for a copy
            you can keep or share.
          </span>
          <a
            className="credit-link"
            href="https://github.com/sohailhaider"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="github" size={15} />
            Created by Sohail Haider
          </a>
        </footer>
      </div>
    </div>
  );
}
