"use client";

import { memo } from "react";
import { Icon } from "./Icon";

export const ZoomBar = memo(function ZoomBar({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
  onFit,
}: {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit: () => void;
}) {
  return (
    <div className="card zoombar">
      <button
        type="button"
        className="btn"
        onClick={onZoomOut}
        title="Zoom out (Ctrl+-)"
        aria-label="Zoom out"
      >
        <Icon name="minus" />
      </button>
      <button
        type="button"
        className="zoom-value"
        onClick={onReset}
        title="Reset to 100% (Ctrl+0)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        className="btn"
        onClick={onZoomIn}
        title="Zoom in (Ctrl++)"
        aria-label="Zoom in"
      >
        <Icon name="plus" />
      </button>
      <span className="divider" aria-hidden="true" />
      <button
        type="button"
        className="btn"
        onClick={onFit}
        title="Zoom to fit"
        aria-label="Zoom to fit"
      >
        <Icon name="fit" />
      </button>
    </div>
  );
});
