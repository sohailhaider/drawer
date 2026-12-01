"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DEFAULT_NOTE_SIZE,
  DEFAULT_SHAPE_SIZE,
  DEFAULT_STYLE,
  NOTE_COLORS,
  TOOL_FOR_KEY,
  createElement,
  downloadBlob,
  loadBoard,
  parseBoard,
  saveBoard,
} from "@/lib/board";
import {
  BIND_GAP,
  PORT_HIT,
  SIDES,
  anchorOn,
  applyBindings,
  autoSide,
  autoSidePair,
  offsetAlong,
  bounds,
  boundsOfMany,
  canConnect,
  clampZoom,
  cloneElements,
  cursorForHandle,
  handlePositions,
  hitTest,
  intersectsBox,
  normalizeBox,
  normalizeElement,
  portPositions,
  recomputePenBounds,
  resizeBox,
  screenToWorld,
  scaleElement,
  worldToScreen,
  type Side,
} from "@/lib/geometry";
import {
  LABEL_INK,
  NOTE_PADDING,
  drawScene,
  fontFor,
  isLabelled,
  measureTextBox,
  noteLines,
  renderToCanvas,
  shapeLabelLayout,
  wrapText,
  type SimBadge,
} from "@/lib/render";
import type {
  Box,
  Camera,
  Element,
  ElementType,
  Handle,
  Point,
  Style,
  Tool,
} from "@/lib/types";
import { formatRate, simulate, type Overrides } from "@/lib/simulate";
import { SNAP_THRESHOLD, snapMove, type Guide } from "@/lib/snap";
import { CONNECTOR_WIDTH } from "@/lib/templates";
import { useScene } from "@/lib/useScene";
import { ContextMenu, type MenuAction } from "./ContextMenu";
import { FormatBar, formatOf, type TextFormat } from "./FormatBar";
import { HelpOverlay } from "./HelpOverlay";
import { Icon } from "./Icon";
import { StylePanel } from "./StylePanel";
import { SimPanel } from "./SimPanel";
import { TemplatePicker } from "./TemplatePicker";
import { Toolbar } from "./Toolbar";
import { TopBar } from "./TopBar";
import { ZoomBar } from "./ZoomBar";

const HANDLE_HIT = 7;
const ERASER_RADIUS = 14;
const CLICK_SIZE_THRESHOLD = 4;
/** Fingers are blunter than a mouse: widen every hit target for touch. */
const TOUCH_SLOP = 11;
const LONG_PRESS_MS = 460;
const LONG_PRESS_SLOP = 10;

type Gesture =
  | { kind: "none" }
  | { kind: "pan"; start: Point; cam: Camera }
  | { kind: "draw"; start: Point }
  | { kind: "pen" }
  | { kind: "erase" }
  | {
      kind: "move";
      start: Point;
      originals: Element[];
      startBox: Box;
      moved: boolean;
    }
  | { kind: "resize"; handle: Handle; startBox: Box; originals: Element[] }
  | { kind: "endpoint"; which: "start" | "end"; original: Element }
  | { kind: "connect"; fromId: string; fromSide: Side; origin: Point }
  | { kind: "marquee"; start: Point; baseIds: Set<string> }
  | { kind: "pinch"; dist: number; mid: Point; cam: Camera };

/** Connectors are poor snap targets — their box is just the chord. */
function isConnector(el: Element): boolean {
  return el.type === "line" || el.type === "arrow";
}

/** The connection port under a screen point, if any. */
function portAt(sp: Point, box: Box, cam: Camera, pad = 0): Side | null {
  const tl = worldToScreen({ x: box.x, y: box.y }, cam);
  const ports = portPositions({
    x: tl.x,
    y: tl.y,
    w: box.w * cam.zoom,
    h: box.h * cam.zoom,
  });
  for (const side of SIDES) {
    const p = ports[side];
    if (Math.hypot(sp.x - p.x, sp.y - p.y) <= PORT_HIT + pad) return side;
  }
  return null;
}

let measureCanvas: HTMLCanvasElement | null = null;
function measureCtx(): CanvasRenderingContext2D {
  if (!measureCanvas) measureCanvas = document.createElement("canvas");
  return measureCanvas.getContext("2d")!;
}

function snapAngle(dx: number, dy: number): Point {
  const len = Math.hypot(dx, dy);
  const step = Math.PI / 12; // 15 degrees
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: Math.cos(angle) * len, y: Math.sin(angle) * len };
}

export default function Board() {
  // applyBindings runs on every scene change, so connectors stay glued to the
  // shapes they link no matter how those shapes move.
  const scene = useScene([], applyBindings);
  const { elements } = scene;

  const [tool, setTool] = useState<Tool>("select");
  const [style, setStyle] = useState<Style>(DEFAULT_STYLE);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<Element | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [editing, setEditing] = useState<{ id: string; isNew: boolean } | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [spaceDown, setSpaceDown] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSim, setShowSim] = useState(false);
  const [simRps, setSimRps] = useState(1000);
  const [simOverrides, setSimOverrides] = useState<Map<string, Overrides>>(new Map());
  const [simDown, setSimDown] = useState<Set<string>>(new Set());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const [cursorHandle, setCursorHandle] = useState<Handle | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [connectTarget, setConnectTarget] = useState<string | null>(null);
  const [overPort, setOverPort] = useState(false);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    world: Point;
    target: Element | null;
  } | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const gesture = useRef<Gesture>({ kind: "none" });
  /** Every finger currently on the canvas, so two of them can pinch. */
  const pointers = useRef(new Map<number, Point>());
  const longPress = useRef<number | null>(null);
  const longPressAt = useRef<Point | null>(null);
  const clipboard = useRef<Element[]>([]);
  const draftRef = useRef<Element | null>(null);
  const didInitCamera = useRef(false);

  // Mirrors so window-level and imperative handlers always see fresh values.
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const selectedRef = useRef(selectedIds);
  selectedRef.current = selectedIds;
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const styleRef = useRef(style);
  styleRef.current = style;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  draftRef.current = draft;

  const selectedElements = useMemo(
    () => elements.filter((el) => selectedIds.has(el.id)),
    [elements, selectedIds],
  );
  const editingElement = editing
    ? elements.find((el) => el.id === editing.id) ?? null
    : null;

  /** The element currently offering connection ports: hovered, else selected. */
  const portsHost = useMemo(() => {
    if (tool !== "select" || editing) return null;
    const id = hoverId ?? (selectedIds.size === 1 ? [...selectedIds][0] : null);
    if (!id) return null;
    const el = elements.find((e) => e.id === id);
    return el && canConnect(el) ? el : null;
  }, [tool, editing, hoverId, selectedIds, elements]);

  const portsBox = useMemo(
    () => (portsHost ? bounds(portsHost) : null),
    [portsHost],
  );
  const portsRef = useRef<{ el: Element; box: Box } | null>(null);
  portsRef.current = portsHost && portsBox ? { el: portsHost, box: portsBox } : null;

  const highlightBox = useMemo(() => {
    if (!connectTarget) return null;
    const el = elements.find((e) => e.id === connectTarget);
    return el ? bounds(el) : null;
  }, [connectTarget, elements]);
  const connectTargetRef = useRef<string | null>(connectTarget);
  connectTargetRef.current = connectTarget;

  /* ------------------------------- sizing ------------------------------- */

  useLayoutEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const measure = () => {
      const w = node.clientWidth;
      const h = node.clientHeight;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  /* ------------------------- load / persist ----------------------------- */

  useEffect(() => {
    const saved = loadBoard();
    if (saved) scene.reset(saved);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => saveBoard(elements), 400);
    return () => clearTimeout(t);
  }, [elements, loaded]);

  const fitToContent = useCallback(
    (padding = 90) => {
      const { w: vw, h: vh } = sizeRef.current;
      if (!vw || !vh) return;
      const b = boundsOfMany(scene.elementsRef.current);
      if (!b || (b.w === 0 && b.h === 0)) {
        setCamera({ x: -vw / 2, y: -vh / 2, zoom: 1 });
        return;
      }
      const zoom = clampZoom(
        Math.min(
          (vw - padding * 2) / Math.max(b.w, 1),
          (vh - padding * 2) / Math.max(b.h, 1),
          1.6,
        ),
      );
      setCamera({
        zoom,
        x: b.x + b.w / 2 - vw / (2 * zoom),
        y: b.y + b.h / 2 - vh / (2 * zoom),
      });
    },
    [scene.elementsRef],
  );

  // Centre the viewport once, after the first measurement.
  useEffect(() => {
    if (didInitCamera.current || !loaded || !size.w) return;
    didInitCamera.current = true;
    fitToContent();
  }, [loaded, size.w, fitToContent]);

  /* -------------------------------- draw -------------------------------- */

  /*
   * The model re-runs whenever the board or the inputs change — it is a pass
   * over a graph of a few dozen boxes, so there is nothing to debounce.
   */
  const simResult = useMemo(
    () =>
      showSim
        ? simulate(elements, { rps: simRps, overrides: simOverrides, down: simDown })
        : null,
    [showSim, elements, simRps, simOverrides, simDown],
  );

  const simBadges = useMemo(() => {
    if (!simResult) return null;
    const map = new Map<string, SimBadge>();
    for (const n of simResult.nodes) {
      if (n.down) {
        map.set(n.id, { text: "down", tone: "down" });
      } else if (n.role === "client") {
        map.set(n.id, { text: `${formatRate(n.load)}/s`, tone: "idle" });
      } else if (n.load <= 0) {
        map.set(n.id, { text: "no traffic", tone: "idle" });
      } else {
        const u = n.utilisation;
        map.set(n.id, {
          text: `${formatRate(n.load)}/s · ${Math.round(u * 100)}%`,
          tone: u >= 1 ? "over" : u >= 0.75 ? "hot" : u >= 0.5 ? "warn" : "ok",
        });
      }
    }
    return map;
  }, [simResult]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.w || !size.h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(size.w * dpr);
    const ph = Math.round(size.h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, {
      elements,
      camera,
      selectedIds,
      draft,
      marquee,
      width: size.w,
      height: size.h,
      dpr,
      showGrid,
      hideIds:
        editing && editingElement && !isLabelled(editingElement)
          ? new Set([editing.id])
          : undefined,
      hideLabelIds:
        editing && editingElement && isLabelled(editingElement)
          ? new Set([editing.id])
          : undefined,
      ports: portsBox,
      highlight: highlightBox,
      guides,
      sim: simBadges,
    });
  }, [
    elements,
    camera,
    selectedIds,
    draft,
    marquee,
    size,
    showGrid,
    editing,
    editingElement,
    portsBox,
    highlightBox,
    guides,
    simBadges,
  ]);

  /* ------------------------------ helpers ------------------------------- */

  const pointOf = (e: { clientX: number; clientY: number }): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const zoomAt = useCallback((next: number, anchor?: Point) => {
    setCamera((cam) => {
      const zoom = clampZoom(next);
      const a = anchor ?? { x: sizeRef.current.w / 2, y: sizeRef.current.h / 2 };
      const w = screenToWorld(a, cam);
      return { zoom, x: w.x - a.x / zoom, y: w.y - a.y / zoom };
    });
  }, []);

  const startEditing = useCallback(
    (id: string, isNew: boolean) => {
      scene.begin();
      setEditing({ id, isNew });
    },
    [scene],
  );

  const commitEditing = useCallback(() => {
    const ed = editingRef.current;
    if (!ed) return;
    setEditing(null);
    const ctx = measureCtx();
    scene.setElements((prev) =>
      prev.flatMap<Element>((el) => {
        if (el.id !== ed.id) return [el];
        if (el.type === "text") {
          const text = el.text.replace(/\s+$/, "");
          if (!text.trim()) return [];
          const m = measureTextBox(ctx, text, el.fontSize, el.bold);
          return [{ ...el, text, w: m.w, h: m.h }];
        }
        if (el.type === "note") {
          const lines = noteLines(ctx, el);
          const needed = lines.length * el.fontSize * 1.35 + NOTE_PADDING * 2;
          return [{ ...el, h: Math.max(el.h, needed) }];
        }
        if (isLabelled(el)) {
          const label = (el.label ?? "").replace(/\s+$/, "");
          if (!label.trim()) return [{ ...el, label: undefined }];
          const l = shapeLabelLayout(ctx, el, label);
          // Grow the shape if the label outgrew it.
          const needed = l.height + l.padY * 2;
          return [{ ...el, label, h: Math.max(el.h, needed) }];
        }
        return [el];
      }),
    );
    scene.end();
  }, [scene]);

  /**
   * Applies a change from the format bar. These are part of the edit already in
   * progress, so they use setElements — the whole edit is one history entry.
   */
  const applyFormat = useCallback(
    (patch: Partial<TextFormat>) => {
      const ed = editingRef.current;
      if (!ed) return;
      scene.setElements((prev) =>
        prev.map((el) => {
          if (el.id !== ed.id) return el;
          const next = { ...el } as Element;
          if (patch.bold !== undefined) next.bold = patch.bold;
          if (patch.align !== undefined) next.align = patch.align;
          if (isLabelled(next)) {
            if (patch.fontSize !== undefined) next.labelSize = patch.fontSize;
            if (patch.color !== undefined) next.labelColor = patch.color;
          } else if (next.type === "text" || next.type === "note") {
            if (patch.fontSize !== undefined) next.fontSize = patch.fontSize;
            if (patch.color !== undefined) next.stroke = patch.color;
            if (next.type === "text") {
              const m = measureTextBox(
                measureCtx(),
                next.text || " ",
                next.fontSize,
                next.bold,
              );
              next.w = m.w;
              next.h = m.h;
            }
          }
          return next;
        }),
      );
    },
    [scene],
  );

  const createTextAt = useCallback(
    (wp: Point) => {
      const el = createElement("text", wp.x, wp.y - style.fontSize * 0.65, style);
      scene.begin();
      scene.setElements((prev) => [...prev, el]);
      setSelectedIds(new Set());
      setEditing({ id: el.id, isNew: true });
      setTool("select");
    },
    [scene, style],
  );

  /**
   * Drops a template or a single node onto the board: re-measures text, finds a
   * free spot near the middle of the viewport, and scrolls to it if needed.
   */
  const insertElements = useCallback(
    (els: Element[]) => {
      if (els.length === 0) return;
      const ctx = measureCtx();
      const measured = els.map((el) =>
        el.type === "text"
          ? { ...el, ...measureTextBox(ctx, el.text, el.fontSize, el.bold) }
          : el,
      );
      const b = boundsOfMany(measured)!;
      const cam = cameraRef.current;
      const { w: vw, h: vh } = sizeRef.current;
      const center = screenToWorld({ x: vw / 2, y: vh / 2 }, cam);

      const spot = (cy: number): Box => ({
        x: center.x - b.w / 2 - 24,
        y: cy - b.h / 2 - 24,
        w: b.w + 48,
        h: b.h + 48,
      });
      const existing = scene.elementsRef.current;
      let cy = center.y;
      for (let i = 0; i < 14; i++) {
        if (!existing.some((el) => intersectsBox(el, spot(cy)))) break;
        cy += b.h + 48;
      }

      const placed = cloneElements(
        measured,
        center.x - (b.x + b.w / 2),
        cy - (b.y + b.h / 2),
      );

      const box: Box = { x: center.x - b.w / 2, y: cy - b.h / 2, w: b.w, h: b.h };
      const view = { x: cam.x, y: cam.y, w: vw / cam.zoom, h: vh / cam.zoom };
      const fits =
        box.x >= view.x &&
        box.y >= view.y &&
        box.x + box.w <= view.x + view.w &&
        box.y + box.h <= view.y + view.h;
      if (!fits) {
        const zoom = clampZoom(
          Math.min(
            cam.zoom,
            (vw - 120) / Math.max(b.w, 1),
            (vh - 120) / Math.max(b.h, 1),
          ),
        );
        setCamera({
          zoom,
          x: box.x + box.w / 2 - vw / (2 * zoom),
          y: box.y + box.h / 2 - vh / (2 * zoom),
        });
      }

      scene.commit((prev) => [...prev, ...placed]);
      setSelectedIds(new Set(placed.map((el) => el.id)));
      setTool("select");
      setShowTemplates(false);
    },
    [scene],
  );

  /** Topmost connectable element under a world point. */
  const connectableAt = useCallback(
    (wp: Point, exceptId?: string): Element | null => {
      const els = scene.elementsRef.current;
      const tol = 4 / cameraRef.current.zoom;
      for (let i = els.length - 1; i >= 0; i--) {
        const el = els[i];
        if (el.id === exceptId || !canConnect(el)) continue;
        if (hitTest(el, wp, tol)) return el;
      }
      return null;
    },
    [scene.elementsRef],
  );

  const eraseAt = useCallback(
    (wp: Point) => {
      const r = ERASER_RADIUS / cameraRef.current.zoom;
      scene.setElements((prev) => prev.filter((el) => !hitTest(el, wp, r)));
    },
    [scene],
  );

  /* ----------------------------- pointer -------------------------------- */

  const cancelLongPress = useCallback(() => {
    if (longPress.current !== null) {
      window.clearTimeout(longPress.current);
      longPress.current = null;
    }
    longPressAt.current = null;
  }, []);

  /**
   * Abandons whatever drag is in flight and leaves no trace of it — a second
   * finger landing mid-drag becomes a pinch, and a long press becomes a menu.
   */
  const cancelGesture = useCallback(() => {
    const g = gesture.current;
    gesture.current = { kind: "none" };
    switch (g.kind) {
      case "pen":
      case "draw":
        setDraft(null);
        break;
      case "connect":
        setDraft(null);
        setConnectTarget(null);
        break;
      case "move":
      case "resize":
      case "endpoint":
      case "erase":
        scene.cancel();
        break;
      case "marquee":
        setMarquee(null);
        break;
    }
    setGuides((gs) => (gs.length > 0 ? [] : gs));
  }, [scene]);

  /**
   * Opens the shape menu: from a right-click, or from a long press, which is
   * all touch has.
   */
  const openMenuAt = useCallback(
    (sp: Point, client: Point, pad = 0) => {
      if (editingRef.current) commitEditing();
      const cam = cameraRef.current;
      const wp = screenToWorld(sp, cam);
      const tol = (6 + pad) / cam.zoom;
      const els = scene.elementsRef.current;
      let target: Element | null = null;
      for (let i = els.length - 1; i >= 0; i--) {
        if (hitTest(els[i], wp, tol)) {
          target = els[i];
          break;
        }
      }
      if (target) {
        if (!selectedRef.current.has(target.id)) setSelectedIds(new Set([target.id]));
      } else {
        setSelectedIds(new Set());
      }
      setTool("select");
      setMenu({ x: client.x, y: client.y, world: wp, target });
    },
    [commitEditing, scene.elementsRef],
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const sp = pointOf(e);
    const wp = screenToWorld(sp, camera);
    const pad = e.pointerType === "touch" ? TOUCH_SLOP : 0;
    canvasRef.current?.setPointerCapture(e.pointerId);
    // A primary pointer is the first contact of a fresh gesture, so anything
    // still listed is a finger whose up event never arrived.
    if (e.isPrimary) pointers.current.clear();
    pointers.current.set(e.pointerId, sp);
    cancelLongPress();

    // Two fingers zoom and pan the board together, whatever the active tool —
    // so a pinch never leaves a stray stroke or selection behind.
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      cancelGesture();
      setMenu(null);
      gesture.current = {
        kind: "pinch",
        dist: Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        cam: cameraRef.current,
      };
      return;
    }
    // A third finger joins an existing pinch without disturbing it.
    if (pointers.current.size > 2 || gesture.current.kind === "pinch") return;

    if (editingRef.current) commitEditing();
    // The canvas no longer takes focus on click, so move focus off whatever
    // panel control was last used, the way clicking the board used to.
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== editorRef.current && active !== document.body) {
      active.blur();
    }

    // Touch has no right button, so a press that stays put opens the menu.
    if (e.pointerType === "touch" && tool === "select" && !spaceDown) {
      const client = { x: e.clientX, y: e.clientY };
      longPressAt.current = sp;
      longPress.current = window.setTimeout(() => {
        longPress.current = null;
        longPressAt.current = null;
        cancelGesture();
        openMenuAt(sp, client, TOUCH_SLOP);
      }, LONG_PRESS_MS);
    }

    if (tool === "pan" || spaceDown || e.button === 1) {
      gesture.current = { kind: "pan", start: sp, cam: camera };
      return;
    }
    if (e.button !== 0) return;

    if (tool === "pen") {
      setDraft(createElement("pen", wp.x, wp.y, style));
      gesture.current = { kind: "pen" };
      return;
    }
    if (tool === "eraser") {
      scene.begin();
      gesture.current = { kind: "erase" };
      eraseAt(wp);
      return;
    }
    if (tool === "text") {
      createTextAt(wp);
      return;
    }
    if (tool !== "select") {
      setDraft(createElement(tool, wp.x, wp.y, style));
      gesture.current = { kind: "draw", start: wp };
      return;
    }

    // --- select tool ---
    const tol = (6 + pad) / camera.zoom;
    const selected = selectedElements;

    // Pulling a connector out of a port beats everything else.
    if (portsHost && portsBox) {
      const side = portAt(sp, portsBox, camera, pad);
      if (side) {
        const origin = anchorOn(portsBox, side);
        const arrow = createElement("arrow", origin.x, origin.y, {
          ...style,
          strokeWidth: CONNECTOR_WIDTH,
        });
        setSelectedIds(new Set());
        setDraft(arrow);
        gesture.current = {
          kind: "connect",
          fromId: portsHost.id,
          fromSide: side,
          origin,
        };
        return;
      }
    }

    if (selected.length === 1 && (selected[0].type === "line" || selected[0].type === "arrow")) {
      const el = selected[0];
      const a = worldToScreen({ x: el.x, y: el.y }, camera);
      const b = worldToScreen({ x: el.x + el.w, y: el.y + el.h }, camera);
      const grabEndpoint = (which: "start" | "end") => {
        // Detach that end first, or the binding would snap it straight back.
        const cleared: Element = {
          ...el,
          ...(which === "start" ? { startBinding: undefined } : { endBinding: undefined }),
        };
        scene.begin();
        scene.setElements((prev) =>
          prev.map((x) => (x.id === el.id ? cleared : x)),
        );
        gesture.current = { kind: "endpoint", which, original: cleared };
      };
      if (Math.hypot(sp.x - a.x, sp.y - a.y) <= HANDLE_HIT + 2 + pad) {
        grabEndpoint("start");
        return;
      }
      if (Math.hypot(sp.x - b.x, sp.y - b.y) <= HANDLE_HIT + 2 + pad) {
        grabEndpoint("end");
        return;
      }
    } else if (selected.length > 0) {
      const box = boundsOfMany(selected)!;
      const tl = worldToScreen({ x: box.x, y: box.y }, camera);
      const handles = handlePositions({
        x: tl.x,
        y: tl.y,
        w: box.w * camera.zoom,
        h: box.h * camera.zoom,
      });
      for (const key of Object.keys(handles) as Exclude<Handle, "start" | "end">[]) {
        const p = handles[key];
        if (
          Math.abs(sp.x - p.x) <= HANDLE_HIT + pad &&
          Math.abs(sp.y - p.y) <= HANDLE_HIT + pad
        ) {
          scene.begin();
          gesture.current = {
            kind: "resize",
            handle: key,
            startBox: box,
            originals: selected,
          };
          return;
        }
      }
    }

    let hit: Element | undefined;
    for (let i = elements.length - 1; i >= 0; i--) {
      if (hitTest(elements[i], wp, tol)) {
        hit = elements[i];
        break;
      }
    }

    if (hit) {
      let ids = selectedIds;
      if (e.shiftKey) {
        ids = new Set(selectedIds);
        if (ids.has(hit.id)) ids.delete(hit.id);
        else ids.add(hit.id);
        setSelectedIds(ids);
        if (!ids.has(hit.id)) {
          gesture.current = { kind: "none" };
          return;
        }
      } else if (!selectedIds.has(hit.id)) {
        ids = new Set([hit.id]);
        setSelectedIds(ids);
      }
      const originals = elements.filter((el) => ids.has(el.id));
      scene.begin();
      gesture.current = {
        kind: "move",
        start: wp,
        originals,
        startBox: boundsOfMany(originals) ?? bounds(hit),
        moved: false,
      };
      return;
    }

    if (!e.shiftKey) setSelectedIds(new Set());
    gesture.current = {
      kind: "marquee",
      start: wp,
      baseIds: e.shiftKey ? new Set(selectedIds) : new Set(),
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const sp = pointOf(e);
    const cam = cameraRef.current;
    const wp = screenToWorld(sp, cam);
    const g = gesture.current;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, sp);

    // A press that wanders is a drag, not a long press.
    const held = longPressAt.current;
    if (held && Math.hypot(sp.x - held.x, sp.y - held.y) > LONG_PRESS_SLOP) {
      cancelLongPress();
    }

    // Track what the cursor is over so ports can appear, and keep them alive
    // while the cursor is on one (ports sit outside the shape).
    if (g.kind === "none" && tool === "select" && !editing) {
      const host = portsRef.current;
      const onPort = host ? portAt(sp, host.box, cam) !== null : false;
      if (onPort !== overPort) setOverPort(onPort);
      if (!onPort) {
        const found = connectableAt(wp);
        const id = found ? found.id : null;
        if (id !== hoverId) setHoverId(id);
      }
    } else if (hoverId && g.kind !== "connect") {
      setHoverId(null);
      setOverPort(false);
    }

    // Resize cursor feedback when hovering a selection handle.
    if (g.kind === "none" && tool === "select" && selectedElements.length > 0) {
      const box = boundsOfMany(selectedElements)!;
      const tl = worldToScreen({ x: box.x, y: box.y }, cam);
      const handles = handlePositions({
        x: tl.x,
        y: tl.y,
        w: box.w * cam.zoom,
        h: box.h * cam.zoom,
      });
      let found: Handle | null = null;
      for (const key of Object.keys(handles) as Exclude<Handle, "start" | "end">[]) {
        const p = handles[key];
        if (Math.abs(sp.x - p.x) <= HANDLE_HIT && Math.abs(sp.y - p.y) <= HANDLE_HIT) {
          found = key;
          break;
        }
      }
      if (found !== cursorHandle) setCursorHandle(found);
    } else if (cursorHandle && g.kind === "none") {
      setCursorHandle(null);
    }

    switch (g.kind) {
      case "pinch": {
        const pts = [...pointers.current.values()];
        if (pts.length < 2) break;
        const [a, b] = pts;
        const dist = Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const zoom = clampZoom(g.cam.zoom * (dist / g.dist));
        // Keep the world point that started between the fingers between them.
        const anchor = screenToWorld(g.mid, g.cam);
        setCamera({ zoom, x: anchor.x - mid.x / zoom, y: anchor.y - mid.y / zoom });
        break;
      }

      case "pan":
        setCamera({
          zoom: g.cam.zoom,
          x: g.cam.x - (sp.x - g.start.x) / g.cam.zoom,
          y: g.cam.y - (sp.y - g.start.y) / g.cam.zoom,
        });
        break;

      case "pen":
        setDraft((d) => {
          if (!d || d.type !== "pen") return d;
          const last = d.points[d.points.length - 1];
          const nx = wp.x - d.x;
          const ny = wp.y - d.y;
          if (Math.hypot(nx - last[0], ny - last[1]) < 1.2 / cam.zoom) return d;
          return { ...d, points: [...d.points, [nx, ny]] };
        });
        break;

      case "draw":
        setDraft((d) => {
          if (!d) return d;
          let w = wp.x - g.start.x;
          let h = wp.y - g.start.y;
          if (e.shiftKey) {
            if (d.type === "line" || d.type === "arrow") {
              const s = snapAngle(w, h);
              w = s.x;
              h = s.y;
            } else {
              const size = Math.max(Math.abs(w), Math.abs(h));
              w = size * (Math.sign(w) || 1);
              h = size * (Math.sign(h) || 1);
            }
          }
          return { ...d, w, h };
        });
        break;

      case "erase":
        eraseAt(wp);
        break;

      case "move": {
        let dx = wp.x - g.start.x;
        let dy = wp.y - g.start.y;
        if (e.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        if (!g.moved && Math.hypot(dx, dy) > 0) g.moved = true;

        // Alt bypasses snapping; Shift is already a precision mode of its own.
        if (!e.altKey && !e.shiftKey) {
          const moving = new Set(g.originals.map((el) => el.id));
          const snap = snapMove(
            { ...g.startBox, x: g.startBox.x + dx, y: g.startBox.y + dy },
            elements.filter((el) => !moving.has(el.id) && !isConnector(el)),
            SNAP_THRESHOLD / cam.zoom,
          );
          dx += snap.dx;
          dy += snap.dy;
          setGuides(snap.guides);
        } else if (guides.length > 0) {
          setGuides([]);
        }

        const byId = new Map(g.originals.map((el) => [el.id, el]));
        scene.setElements((prev) =>
          prev.map((el) => {
            const o = byId.get(el.id);
            return o ? { ...o, x: o.x + dx, y: o.y + dy } : el;
          }),
        );
        break;
      }

      case "resize": {
        const keepAspect =
          e.shiftKey ||
          g.originals.some((el) => el.type === "pen" || el.type === "text");
        let nb = resizeBox(g.startBox, g.handle, wp, keepAspect && g.handle.length === 2);
        if (Math.abs(nb.w) < 1) nb = { ...nb, w: Math.sign(nb.w) || 1 };
        if (Math.abs(nb.h) < 1) nb = { ...nb, h: Math.sign(nb.h) || 1 };
        const byId = new Map(g.originals.map((el) => [el.id, el]));
        scene.setElements((prev) =>
          prev.map((el) => {
            const o = byId.get(el.id);
            return o ? scaleElement(o, g.startBox, nb) : el;
          }),
        );
        break;
      }

      case "endpoint": {
        const o = g.original;
        let next: Element;
        if (g.which === "start") {
          next = { ...o, x: wp.x, y: wp.y, w: o.x + o.w - wp.x, h: o.y + o.h - wp.y };
        } else {
          next = { ...o, w: wp.x - o.x, h: wp.y - o.y };
        }
        if (e.shiftKey) {
          const s = snapAngle(next.w, next.h);
          next = { ...next, w: s.x, h: s.y };
          if (g.which === "start") {
            next = { ...next, x: o.x + o.w - s.x, y: o.y + o.h - s.y };
          }
        }
        scene.setElements((prev) => prev.map((el) => (el.id === o.id ? next : el)));
        break;
      }

      case "connect": {
        const target = connectableAt(wp, g.fromId);
        if ((target?.id ?? null) !== connectTargetRef.current) {
          setConnectTarget(target?.id ?? null);
        }
        // Preview the real anchor and curve, not a straight line to the cursor.
        let end = wp;
        let endSide: Side | undefined;
        if (target) {
          const source = elements.find((el) => el.id === g.fromId);
          const tb = bounds(target);
          endSide = source
            ? autoSidePair(bounds(source), tb)[1]
            : autoSide(tb, g.origin);
          end = offsetAlong(anchorOn(tb, endSide), endSide, BIND_GAP);
        }
        setDraft((d) =>
          d && (d.type === "arrow" || d.type === "line")
            ? {
                ...d,
                x: g.origin.x,
                y: g.origin.y,
                w: end.x - g.origin.x,
                h: end.y - g.origin.y,
                startSide: g.fromSide,
                endSide,
              }
            : d,
        );
        break;
      }

      case "marquee": {
        const box = normalizeBox({
          x: g.start.x,
          y: g.start.y,
          w: wp.x - g.start.x,
          h: wp.y - g.start.y,
        });
        setMarquee(box);
        const ids = new Set(g.baseIds);
        for (const el of elements) if (intersectsBox(el, box)) ids.add(el.id);
        setSelectedIds(ids);
        break;
      }
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    cancelLongPress();
    canvasRef.current?.releasePointerCapture?.(e.pointerId);

    // Lifting one finger out of a pinch ends the gesture rather than starting
    // a drag with whichever finger is still down.
    if (g.kind === "pinch") {
      if (pointers.current.size < 2) gesture.current = { kind: "none" };
      return;
    }

    gesture.current = { kind: "none" };
    if (guides.length > 0) setGuides([]);

    switch (g.kind) {
      case "pen": {
        const d = draftRef.current;
        setDraft(null);
        if (!d || d.type !== "pen") break;
        const el = recomputePenBounds(
          d.points.length === 1
            ? { ...d, points: [...d.points, [0.01, 0.01]] as [number, number][] }
            : d,
        );
        scene.commit((prev) => [...prev, el]);
        break;
      }

      case "draw": {
        const d = draftRef.current;
        setDraft(null);
        if (!d) break;
        let el: Element = d;
        if (
          Math.abs(el.w) < CLICK_SIZE_THRESHOLD &&
          Math.abs(el.h) < CLICK_SIZE_THRESHOLD
        ) {
          if (el.type === "line" || el.type === "arrow") {
            el = { ...el, w: 170, h: 0 };
          } else {
            const def = el.type === "note" ? DEFAULT_NOTE_SIZE : DEFAULT_SHAPE_SIZE;
            el = { ...el, x: el.x - def.w / 2, y: el.y - def.h / 2, ...def };
          }
        }
        // An arrow drawn from one shape to another binds to both, so it keeps
        // up when either shape moves later.
        if (el.type === "line" || el.type === "arrow") {
          const from = connectableAt(g.start);
          const to = connectableAt({ x: el.x + el.w, y: el.y + el.h }, from?.id);
          if (from) el = { ...el, startBinding: { id: from.id, side: "auto" } };
          if (to) el = { ...el, endBinding: { id: to.id, side: "auto" } };
        }
        el = normalizeElement(el);
        scene.commit((prev) => [...prev, el]);
        setSelectedIds(new Set([el.id]));
        setTool("select");
        if (el.type === "note") startEditing(el.id, true);
        break;
      }

      case "connect": {
        const d = draftRef.current;
        setDraft(null);
        const targetId = connectTargetRef.current;
        setConnectTarget(null);
        if (!d || d.type !== "arrow") break;
        // A stray click on a port that went nowhere shouldn't leave a stub.
        if (!targetId && Math.hypot(d.w, d.h) < 10) break;
        const connector: Element = {
          ...d,
          startBinding: { id: g.fromId, side: g.fromSide },
          endBinding: targetId ? { id: targetId, side: "auto" } : undefined,
        };
        scene.commit((prev) => [...prev, connector]);
        setSelectedIds(new Set([connector.id]));
        break;
      }

      case "endpoint": {
        const wp = screenToWorld(pointOf(e), cameraRef.current);
        const target = connectableAt(wp, g.original.id);
        const binding = target ? { id: target.id, side: "auto" as const } : undefined;
        scene.setElements((prev) =>
          prev.map((el) =>
            el.id === g.original.id
              ? {
                  ...el,
                  ...(g.which === "start"
                    ? { startBinding: binding }
                    : { endBinding: binding }),
                }
              : el,
          ),
        );
        scene.end();
        break;
      }

      case "move":
      case "resize": {
        scene.setElements((prev) => prev.map((el) => normalizeElement(el)));
        scene.end();
        break;
      }

      case "erase":
        scene.end();
        break;

      case "marquee":
        setMarquee(null);
        break;
    }
  };

  const onDoubleClick = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointers.current.size > 1) return;
    const wp = screenToWorld(pointOf(e), camera);
    const tol = (e.pointerType === "touch" ? 6 + TOUCH_SLOP : 6) / camera.zoom;
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (hitTest(el, wp, tol)) {
        if (el.type === "text" || el.type === "note" || isLabelled(el)) {
          setSelectedIds(new Set());
          startEditing(el.id, false);
        }
        return;
      }
    }
    if (tool === "select") createTextAt(wp);
  };

  /* ------------------------------- wheel -------------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setMenu(null);
      const rect = canvas.getBoundingClientRect();
      const sp = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (e.ctrlKey || e.metaKey) {
        zoomAt(cameraRef.current.zoom * Math.exp(-e.deltaY * 0.0022), sp);
      } else {
        setCamera((cam) => ({
          ...cam,
          x: cam.x + e.deltaX / cam.zoom,
          y: cam.y + e.deltaY / cam.zoom,
        }));
      }
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  /* ---------------------------- scene actions --------------------------- */

  const deleteSelection = useCallback(() => {
    const ids = selectedRef.current;
    if (ids.size === 0) return;
    scene.commit((prev) => prev.filter((el) => !ids.has(el.id)));
    setSelectedIds(new Set());
  }, [scene]);

  const copySelection = useCallback(() => {
    const ids = selectedRef.current;
    clipboard.current = scene.elementsRef.current.filter((el) => ids.has(el.id));
  }, [scene.elementsRef]);

  const pasteClipboard = useCallback(
    (at?: Point) => {
      const items = clipboard.current;
      if (items.length === 0) return;
      let dx = 24;
      let dy = 24;
      if (at) {
        const b = boundsOfMany(items)!;
        dx = at.x - (b.x + b.w / 2);
        dy = at.y - (b.y + b.h / 2);
      }
      const copies = cloneElements(items, dx, dy);
      scene.commit((prev) => [...prev, ...copies]);
      setSelectedIds(new Set(copies.map((c) => c.id)));
    },
    [scene],
  );

  const duplicateSelection = useCallback(() => {
    copySelection();
    pasteClipboard();
  }, [copySelection, pasteClipboard]);

  const reorder = useCallback(
    (dir: "front" | "back") => {
      const ids = selectedRef.current;
      if (ids.size === 0) return;
      scene.commit((prev) => {
        const picked = prev.filter((el) => ids.has(el.id));
        const rest = prev.filter((el) => !ids.has(el.id));
        return dir === "front" ? [...rest, ...picked] : [...picked, ...rest];
      });
    },
    [scene],
  );

  const applyStyle = useCallback(
    (patch: Partial<Style>) => {
      setStyle((s) => ({ ...s, ...patch }));
      const ids = selectedRef.current;
      if (ids.size === 0) return;
      scene.commit((prev) =>
        prev.map((el) => {
          if (!ids.has(el.id)) return el;
          const next = { ...el } as Element;
          if (patch.stroke !== undefined && next.type !== "note") next.stroke = patch.stroke;
          if (patch.fill !== undefined) {
            if (next.type === "note") {
              next.fill = patch.fill === "transparent" ? NOTE_COLORS[0] : patch.fill;
            } else if (next.type !== "pen" && next.type !== "text") {
              next.fill = patch.fill;
            }
          }
          if (patch.strokeWidth !== undefined) next.strokeWidth = patch.strokeWidth;
          if (patch.opacity !== undefined) next.opacity = patch.opacity;
          if (patch.dash !== undefined && next.type !== "note") next.dash = patch.dash;
          if (patch.fontSize !== undefined) {
            if (next.type === "text") {
              next.fontSize = patch.fontSize;
              const m = measureTextBox(measureCtx(), next.text, next.fontSize, next.bold);
              next.w = m.w;
              next.h = m.h;
            } else if (next.type === "note") {
              next.fontSize = patch.fontSize;
            } else if (isLabelled(next)) {
              next.labelSize = patch.fontSize;
            }
          }
          return next;
        }),
      );
    },
    [scene],
  );

  const clearBoard = useCallback(() => {
    if (scene.elementsRef.current.length === 0) return;
    if (!window.confirm("Clear the whole board? You can still undo this.")) return;
    scene.commit([]);
    setSelectedIds(new Set());
  }, [scene]);

  const exportPng = useCallback(() => {
    const ids = selectedRef.current;
    const all = scene.elementsRef.current;
    const subject = ids.size > 0 ? all.filter((el) => ids.has(el.id)) : all;
    if (subject.length === 0) return;
    renderToCanvas(subject).toBlob((blob) => {
      if (blob) downloadBlob(blob, "board.png");
    }, "image/png");
  }, [scene.elementsRef]);

  const exportJson = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify({ version: 1, elements: scene.elementsRef.current }, null, 2)],
      { type: "application/json" },
    );
    downloadBlob(blob, "board.json");
  }, [scene.elementsRef]);

  const importJson = useCallback(
    async (file: File) => {
      const parsed = parseBoard(await file.text());
      if (!parsed) {
        window.alert("That file isn't a board export.");
        return;
      }
      scene.reset(parsed);
      setSelectedIds(new Set());
      setTimeout(() => fitToContent(), 0);
    },
    [scene, fitToContent],
  );

  const pickTool = useCallback((next: Tool) => {
    setTool(next);
    if (next !== "select") {
      setSelectedIds(new Set());
      setHoverId(null);
      setOverPort(false);
    }
  }, []);

  /* ----------------------------- keyboard ------------------------------- */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;

      if (mod && key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) scene.redo();
        else scene.undo();
        return;
      }
      if (mod && key.toLowerCase() === "y") {
        e.preventDefault();
        scene.redo();
        return;
      }
      if (mod && key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedIds(new Set(scene.elementsRef.current.map((el) => el.id)));
        setTool("select");
        return;
      }
      if (mod && key.toLowerCase() === "c") {
        copySelection();
        return;
      }
      if (mod && key.toLowerCase() === "v") {
        pasteClipboard();
        return;
      }
      if (mod && key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelection();
        return;
      }
      if (mod && (key === "0" || key === ")")) {
        e.preventDefault();
        zoomAt(1);
        return;
      }
      if (mod && (key === "=" || key === "+")) {
        e.preventDefault();
        zoomAt(cameraRef.current.zoom * 1.2);
        return;
      }
      if (mod && key === "-") {
        e.preventDefault();
        zoomAt(cameraRef.current.zoom / 1.2);
        return;
      }
      if (mod) return;

      if (key === "Delete" || key === "Backspace") {
        e.preventDefault();
        deleteSelection();
        return;
      }
      if (key === " ") {
        e.preventDefault();
        setSpaceDown(true);
        return;
      }
      if (key === "Escape") {
        // Safety net: if an editor is open but somehow not focused, this
        // handler sees the key instead of the textarea. Close it properly
        // rather than leaving an orphaned empty element behind.
        if (editingRef.current) {
          commitEditing();
          return;
        }
        setSelectedIds(new Set());
        setTool("select");
        setShowHelp(false);
        return;
      }
      if (key === "?") {
        setShowHelp((v) => !v);
        return;
      }
      if (key === "Enter") {
        const ids = selectedRef.current;
        if (ids.size === 1) {
          const el = scene.elementsRef.current.find((x) => ids.has(x.id));
          if (el && (el.type === "text" || el.type === "note" || isLabelled(el))) {
            e.preventDefault();
            setSelectedIds(new Set());
            startEditing(el.id, false);
          }
        }
        return;
      }
      const next = TOOL_FOR_KEY[key.toLowerCase()];
      if (next) {
        pickTool(next);
        return;
      }
      if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") {
        const ids = selectedRef.current;
        if (ids.size === 0) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
        const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
        scene.commit((prev) =>
          prev.map((el) => (ids.has(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el)),
        );
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") setSpaceDown(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    scene,
    copySelection,
    pasteClipboard,
    duplicateSelection,
    deleteSelection,
    pickTool,
    startEditing,
    commitEditing,
    zoomAt,
  ]);

  /* ---------------------------- text editor ----------------------------- */

  useEffect(() => {
    if (!editing) return;
    const node = editorRef.current;
    if (!node) return;
    // Safe to focus immediately: the canvas suppresses the compatibility
    // mousedown that would otherwise pull focus straight back out (see the
    // canvas onMouseDown below).
    node.focus();
    const len = node.value.length;
    node.setSelectionRange(len, len);
  }, [editing]);

  const editorStyle = useMemo(() => {
    if (!editingElement) return undefined;
    const el = editingElement;
    const p = worldToScreen({ x: el.x, y: el.y }, camera);
    const z = camera.zoom;
    if (isLabelled(el)) {
      const b = bounds(el);
      const tl = worldToScreen({ x: b.x, y: b.y }, camera);
      const l = shapeLabelLayout(measureCtx(), el, el.label || " ");
      return {
        left: tl.x,
        top: tl.y,
        width: b.w * z,
        height: b.h * z,
        paddingTop: Math.max(l.top - b.y, 0) * z,
        paddingLeft: l.padX * z,
        paddingRight: l.padX * z,
        fontSize: l.fontSize * z,
        fontWeight: el.bold ? 600 : 400,
        lineHeight: 1.3,
        textAlign: l.align,
        color: el.labelColor ?? LABEL_INK,
        background: "transparent",
        whiteSpace: "pre-wrap" as const,
      };
    }
    if (el.type !== "text" && el.type !== "note") return undefined;
    if (el.type === "note") {
      return {
        left: p.x,
        top: p.y,
        width: el.w * z,
        minHeight: el.h * z,
        padding: NOTE_PADDING * z,
        fontSize: el.fontSize * z,
        fontWeight: el.bold ? 600 : 400,
        textAlign: el.align ?? "left",
        lineHeight: 1.35,
        color: el.stroke,
        background: el.fill,
        borderRadius: 10 * z,
        whiteSpace: "pre-wrap" as const,
        boxShadow: "0 3px 10px rgba(15,23,42,0.18)",
      };
    }
    const m = measureTextBox(measureCtx(), el.text || " ", el.fontSize, el.bold);
    return {
      left: p.x,
      top: p.y,
      width: Math.max(m.w + el.fontSize * 0.8, 40) * z,
      height: Math.max(m.h, el.fontSize * 1.3) * z,
      padding: 0,
      fontSize: el.fontSize * z,
      fontWeight: el.bold ? 600 : 400,
      textAlign: el.align ?? "left",
      lineHeight: 1.3,
      color: el.stroke,
      background: "transparent",
      whiteSpace: "pre" as const,
    };
  }, [editingElement, camera]);

  // Mode drives a custom high-contrast cursor from CSS; only the eight resize
  // cursors are set inline, since those are native and direction-dependent.
  const insertShapeAt = useCallback(
    (type: ElementType, wp: Point) => {
      setMenu(null);
      if (type === "text") {
        createTextAt(wp);
        return;
      }
      const def = type === "note" ? DEFAULT_NOTE_SIZE : DEFAULT_SHAPE_SIZE;
      const el: Element = {
        ...createElement(type, wp.x - def.w / 2, wp.y - def.h / 2, style),
        ...def,
      };
      scene.commit((prev) => [...prev, el]);
      setSelectedIds(new Set([el.id]));
      setTool("select");
      if (el.type === "note") startEditing(el.id, true);
    },
    [scene, style, createTextAt, startEditing],
  );

  const runMenuAction = useCallback(
    (action: MenuAction) => {
      const m = menu;
      setMenu(null);
      if (!m) return;
      switch (action) {
        case "edit":
          if (m.target) {
            setSelectedIds(new Set());
            startEditing(m.target.id, false);
          }
          break;
        case "duplicate":
          duplicateSelection();
          break;
        case "front":
          reorder("front");
          break;
        case "back":
          reorder("back");
          break;
        case "delete":
          deleteSelection();
          break;
        case "paste":
          pasteClipboard(m.world);
          break;
        case "selectAll":
          setSelectedIds(new Set(scene.elementsRef.current.map((el) => el.id)));
          break;
        case "templates":
          setShowTemplates(true);
          break;
      }
    },
    [
      menu,
      startEditing,
      duplicateSelection,
      reorder,
      deleteSelection,
      pasteClipboard,
      scene.elementsRef,
    ],
  );

  const FORMAT_BAR_W = 352;
  const formatBar = useMemo(() => {
    if (!editingElement || !size.w) return null;
    // The bar scrolls sideways once it no longer fits, so clamp against the
    // width it actually gets rather than its ideal one.
    const barW = Math.min(FORMAT_BAR_W, size.w - 24);
    const b = bounds(editingElement);
    const tl = worldToScreen({ x: b.x, y: b.y }, camera);
    const left = Math.min(
      Math.max(tl.x + (b.w * camera.zoom) / 2 - barW / 2, 12),
      Math.max(size.w - barW - 12, 12),
    );
    const above = tl.y - 56;
    // Flip below the element when there is no room above it.
    const top = above >= 12 ? above : tl.y + b.h * camera.zoom + 14;
    return { left, top, format: formatOf(editingElement) };
  }, [editingElement, camera, size.w]);

  const cursorMode =
    spaceDown || tool === "pan"
      ? gesture.current.kind === "pan"
        ? "grabbing"
        : "grab"
      : overPort
        ? "connect"
        : cursorHandle
          ? "resize"
          : tool === "select"
            ? "default"
            : tool === "eraser"
              ? "erase"
              : "draw";

  return (
    <div className="board" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="board-canvas"
        data-cursor={cursorMode}
        style={{
          cursor:
            cursorMode === "resize" && cursorHandle
              ? cursorForHandle(cursorHandle)
              : undefined,
          width: size.w,
          height: size.h,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        // pointerdown is followed by a compatibility mousedown whose default
        // action moves focus to the body. That blurred the text editor the
        // instant it opened — committing an edit that never happened and
        // deleting the empty element. The canvas needs no native focus
        // behaviour of its own, and clicks that should end an edit already
        // commit it explicitly in onPointerDown.
        onMouseDown={(e) => e.preventDefault()}
        onPointerLeave={() => {
          setHoverId(null);
          setOverPort(false);
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => {
          e.preventDefault();
          openMenuAt(pointOf(e), { x: e.clientX, y: e.clientY });
        }}
      />

      {editingElement && editorStyle && (
        <textarea
          ref={editorRef}
          className="board-editor"
          style={editorStyle}
          value={
            isLabelled(editingElement)
              ? editingElement.label ?? ""
              : editingElement.type === "text" || editingElement.type === "note"
                ? editingElement.text
                : ""
          }
          onChange={(e) => {
            const value = e.target.value;
            scene.setElements((prev) =>
              prev.map((el) => {
                if (el.id !== editingElement.id) return el;
                if (isLabelled(el)) return { ...el, label: value };
                if (el.type === "text" || el.type === "note") return { ...el, text: value };
                return el;
              }),
            );
          }}
          onBlur={commitEditing}
          onKeyDown={(e) => {
            if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
              e.preventDefault();
              commitEditing();
            }
          }}
          spellCheck={false}
        />
      )}

      {formatBar && (
        <FormatBar
          format={formatBar.format}
          left={formatBar.left}
          top={formatBar.top}
          onChange={applyFormat}
        />
      )}

      <TopBar
        canUndo={scene.canUndo}
        canRedo={scene.canRedo}
        onUndo={scene.undo}
        onRedo={scene.redo}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        hasSelection={selectedIds.size > 0}
        onExportPng={exportPng}
        onExportJson={exportJson}
        onImport={() => fileRef.current?.click()}
        onClear={clearBoard}
        onHelp={() => setShowHelp((v) => !v)}
        onTemplates={() => setShowTemplates(true)}
        simulating={showSim}
        onSimulate={() => setShowSim((v) => !v)}
      />

      {/*
       * On a desktop these three keep their own corners (the dock is
       * display: contents). On a narrow screen the dock becomes a column that
       * stacks them above one another, so nothing overlaps.
       */}
      <div className="bottom-dock">
        <StylePanel
          style={style}
          tool={tool}
          selection={selectedElements}
          onChange={applyStyle}
          onDelete={deleteSelection}
          onDuplicate={duplicateSelection}
          onReorder={reorder}
        />

        <ZoomBar
          zoom={camera.zoom}
          onZoomIn={() => zoomAt(camera.zoom * 1.2)}
          onZoomOut={() => zoomAt(camera.zoom / 1.2)}
          onReset={() => zoomAt(1)}
          onFit={() => fitToContent()}
        />

        <Toolbar tool={tool} onPick={pickTool} />

        {showSim && (
          <SimPanel
            result={simResult}
            rps={simRps}
            onRps={setSimRps}
            onOverride={(id, patch) =>
              setSimOverrides((prev) => {
                const next = new Map(prev);
                next.set(id, { ...next.get(id), ...patch });
                return next;
              })
            }
            onToggleDown={(id) =>
              setSimDown((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onSelect={(ids) => setSelectedIds(new Set(ids))}
            onReset={() => {
              setSimRps(1000);
              setSimOverrides(new Map());
              setSimDown(new Set());
            }}
            onClose={() => setShowSim(false)}
          />
        )}
      </div>

      <a
        className="card credit"
        href="https://github.com/sohailhaider"
        target="_blank"
        rel="noopener noreferrer"
        title="Sohail Haider on GitHub"
      >
        <Icon name="github" size={16} />
        <span>
          Created by <strong>Sohail Haider</strong>
        </span>
      </a>

      {loaded && elements.length === 0 && !draft && (
        <div className="empty">
          <button
            type="button"
            className="empty-cta"
            onClick={() => setShowTemplates(true)}
          >
            <Icon name="template" />
            Start from a template
          </button>
          <p>
            Pick the problem you have, drop in a shape or a whole diagram — or just
            draw on the blank canvas.
          </p>
        </div>
      )}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          target={menu.target}
          canPaste={clipboard.current.length > 0}
          onShape={(type) => insertShapeAt(type, menu.world)}
          onAction={runMenuAction}
          onClose={() => setMenu(null)}
        />
      )}

      {showTemplates && (
        <TemplatePicker
          onInsert={insertElements}
          onClose={() => setShowTemplates(false)}
        />
      )}

      {showHelp && <HelpOverlay onClose={() => setShowHelp(false)} />}

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void importJson(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
