import type { SVGProps } from "react";

export type IconName =
  | "select"
  | "pan"
  | "pen"
  | "eraser"
  | "rect"
  | "ellipse"
  | "diamond"
  | "line"
  | "arrow"
  | "text"
  | "note"
  | "undo"
  | "redo"
  | "plus"
  | "minus"
  | "fit"
  | "grid"
  | "download"
  | "upload"
  | "image"
  | "trash"
  | "front"
  | "back"
  | "copy"
  | "close"
  | "keyboard"
  | "template"
  | "pulse"
  | "more"
  | "touch"
  | "align-left"
  | "align-center"
  | "align-right"
  | "github";

const PATHS: Record<IconName, string> = {
  select: "M5 3l13 8-6 1-2.5 6z",
  pan: "M9 11V5.5a1.5 1.5 0 013 0V11m0-1.5a1.5 1.5 0 013 0V13m0-2a1.5 1.5 0 013 0v4a5 5 0 01-5 5h-1.6a5 5 0 01-3.9-1.9L6 15.2a1.6 1.6 0 012.4-2.1L9 13.8V11",
  pen: "M4 20l1-4L16.2 4.8a2 2 0 012.9 0l.1.1a2 2 0 010 2.9L8 19l-4 1z",
  eraser: "M8.5 19.5h11M15.8 4.7l3.5 3.5a1.6 1.6 0 010 2.3l-8.3 8.3a1.6 1.6 0 01-2.3 0L5.2 15.3a1.6 1.6 0 010-2.3l8.3-8.3a1.6 1.6 0 012.3 0z",
  rect: "M4.5 5.5h15v13h-15z",
  ellipse: "M12 5.5c4.1 0 7.5 2.9 7.5 6.5s-3.4 6.5-7.5 6.5S4.5 15.6 4.5 12 7.9 5.5 12 5.5z",
  diamond: "M12 3.8l8.2 8.2L12 20.2 3.8 12z",
  line: "M5 19L19 5",
  arrow: "M5 19L19 5m0 0h-6m6 0v6",
  text: "M6 6h12M12 6v13M9 19h6",
  note: "M5 5h14v9l-5 5H5z M19 14h-5v5",
  undo: "M4 9h10a5 5 0 110 10H8M4 9l4-4M4 9l4 4",
  redo: "M20 9H10a5 5 0 100 10h6M20 9l-4-4M20 9l-4 4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  grid: "M4 9h16M4 15h16M9 4v16M15 4v16",
  download: "M12 4v11m0 0l-4-4m4 4l4-4M5 19h14",
  upload: "M12 16V5m0 0L8 9m4-4l4 4M5 19h14",
  image: "M4 5.5h16v13H4zM4 15l4.5-4 4 3.5 3-2.5L20 16M15.5 9.2h.01",
  trash: "M4.5 7h15M9 7V4.5h6V7M6.5 7l1 12.5h9L17.5 7M10.5 10.5v6M13.5 10.5v6",
  front: "M12 3.5l8 4.5-8 4.5-8-4.5zM4 15l8 4.5 8-4.5",
  back: "M12 11.5l8 4.5-8 4.5-8-4.5zM4 8l8-4.5L20 8",
  copy: "M8.5 8.5V5.5h10v10h-3M5.5 8.5h10v10h-10z",
  close: "M6 6l12 12M18 6L6 18",
  keyboard: "M4 7h16v10H4zM7 10h.01M11 10h.01M15 10h.01M8 14h8",
  template: "M4 5h16v14H4zM4 9.5h16M9.5 9.5V19",
  pulse: "M3 12.5h3.6l2.7-7 4 14.5 2.8-7.5H21",
  more: "M12 5.6h.01M12 12h.01M12 18.4h.01",
  touch: "M9 11.5V6a1.6 1.6 0 013.2 0v8M12.2 10.3a1.5 1.5 0 013 0V15m0-3.2a1.5 1.5 0 013 0V17a4.5 4.5 0 01-4.5 4.5h-2a4.3 4.3 0 01-3.4-1.7l-2.6-3.4a1.6 1.6 0 012.4-2.1l1 1.1",
  "align-left": "M4 6h16M4 10.5h10M4 15h16M4 19.5h10",
  "align-center": "M4 6h16M7 10.5h10M4 15h16M7 19.5h10",
  "align-right": "M4 6h16M10 10.5h10M4 15h16M10 19.5h10",
  github:
    "M12 .5a11.5 11.5 0 00-3.64 22.42c.58.1.79-.25.79-.56v-2.17c-3.2.63-3.96-.95-4.2-1.83-.13-.34-.7-1.39-1.2-1.67-.4-.22-.99-.76-.02-.78.92-.01 1.57.84 1.79 1.19 1.05 1.76 2.72 1.26 3.39.96.1-.75.4-1.26.74-1.55-2.84-.32-5.8-1.42-5.8-6.3 0-1.39.5-2.54 1.3-3.43-.13-.32-.57-1.62.13-3.38 0 0 1.07-.34 3.5 1.31a11.9 11.9 0 016.37 0c2.43-1.65 3.5-1.31 3.5-1.31.7 1.76.26 3.06.13 3.38.81.89 1.3 2.03 1.3 3.43 0 4.9-2.97 5.98-5.8 6.3.46.39.86 1.16.86 2.35v3.49c0 .31.2.67.79.56A11.5 11.5 0 0012 .5z",
};

const FILLED: Partial<Record<IconName, boolean>> = { select: true };
/** Logo marks are filled shapes with no stroke. */
const SOLID: Partial<Record<IconName, boolean>> = { github: true };

export function Icon({
  name,
  size = 19,
  ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 2.4 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path
        d={PATHS[name]}
        fill={SOLID[name] || FILLED[name] ? "currentColor" : "none"}
        stroke={SOLID[name] ? "none" : "currentColor"}
        fillRule={SOLID[name] ? "evenodd" : undefined}
        clipRule={SOLID[name] ? "evenodd" : undefined}
      />
    </svg>
  );
}
