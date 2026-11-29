"use client";

import { useCallback, useReducer, useRef, useState } from "react";
import type { Element } from "./types";

const LIMIT = 200;

type Updater = Element[] | ((prev: Element[]) => Element[]);

/**
 * Scene state with undo/redo. Gestures wrap their changes in begin()/end() so
 * a whole drag lands as one history entry instead of one per pointer move.
 */
export function useScene(
  initial: Element[] = [],
  /** Runs on every change — used to keep bound connectors glued to shapes. */
  normalize?: (els: Element[]) => Element[],
) {
  const [elements, setElementsState] = useState<Element[]>(initial);
  const ref = useRef<Element[]>(initial);
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;
  const past = useRef<Element[][]>([]);
  const future = useRef<Element[][]>([]);
  const pending = useRef<Element[] | null>(null);
  const [, bump] = useReducer((c: number) => c + 1, 0);

  const setElements = useCallback((next: Updater) => {
    const raw = typeof next === "function" ? next(ref.current) : next;
    const value = normalizeRef.current ? normalizeRef.current(raw) : raw;
    ref.current = value;
    setElementsState(value);
  }, []);

  const begin = useCallback(() => {
    pending.current = ref.current;
  }, []);

  const end = useCallback(() => {
    const snap = pending.current;
    pending.current = null;
    if (!snap || snap === ref.current) return;
    past.current.push(snap);
    if (past.current.length > LIMIT) past.current.shift();
    future.current = [];
    bump();
  }, []);

  /**
   * Drops the change in progress and puts the scene back as begin() found it.
   * A second finger landing mid-drag turns the gesture into a pinch, and the
   * half-finished move or resize should leave no trace.
   */
  const cancel = useCallback(() => {
    const snap = pending.current;
    pending.current = null;
    if (snap && snap !== ref.current) setElements(snap);
  }, [setElements]);

  /** One-shot change that becomes a single history entry. */
  const commit = useCallback(
    (next: Updater) => {
      begin();
      setElements(next);
      end();
    },
    [begin, end, setElements],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(ref.current);
    setElements(prev);
    bump();
  }, [setElements]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(ref.current);
    setElements(next);
    bump();
  }, [setElements]);

  /** Replace the scene without keeping history (load / import). */
  const reset = useCallback(
    (els: Element[]) => {
      past.current = [];
      future.current = [];
      pending.current = null;
      setElements(els);
      bump();
    },
    [setElements],
  );

  return {
    elements,
    elementsRef: ref,
    setElements,
    begin,
    end,
    cancel,
    commit,
    undo,
    redo,
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
