"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";

export type DragSelectMode = "select" | "deselect";

export interface UseDragSelectOptions {
  /** Keys in the visible order (already sorted and filtered). */
  orderedKeys: string[];
  /** Current selection set. */
  selectedKeys: Set<string>;
  /** Callback receiving the full next selection set. */
  onChangeSelected: (next: Set<string>) => void;
  /** Disables drag, click, and shift-click handling. */
  disabled?: boolean;
}

export interface DragSelectCellProps {
  onMouseDown: (e: React.MouseEvent) => void;
  onClick: (e: React.MouseEvent) => void;
}

export interface DragSelectRowProps {
  onMouseEnter: () => void;
  onClickCapture: (e: React.MouseEvent) => void;
}

export interface UseDragSelectResult {
  /** True while dragging across rows after mousedown on a selection cell. */
  isDragging: boolean;
  /** Spread on the selection cell (td wrapping the checkbox). */
  getCellProps: (key: string) => DragSelectCellProps;
  /** Spread on the row (tr). Extends range on hover and blocks post-drag click. */
  getRowProps: (key: string) => DragSelectRowProps;
  /** Toggle a single key. */
  toggle: (key: string) => void;
}

interface DragState {
  anchorKey: string;
  mode: DragSelectMode;
}

function rangeKeys(orderedKeys: string[], a: string, b: string): string[] {
  const i = orderedKeys.indexOf(a);
  const j = orderedKeys.indexOf(b);
  if (i === -1 || j === -1) return j === -1 ? [] : [b];
  const [from, to] = i <= j ? [i, j] : [j, i];
  return orderedKeys.slice(from, to + 1);
}

function applyMode(
  base: Set<string>,
  keys: string[],
  mode: DragSelectMode,
): Set<string> {
  const next = new Set(base);
  for (const k of keys) {
    if (mode === "select") next.add(k);
    else next.delete(k);
  }
  return next;
}

/**
 * Click and drag row selection for tables keyed by string ids.
 * Mousedown on a checkbox cell starts drag selection immediately,
 * mouseenter on rows extends the continuous range from the anchor,
 * shift-click selects a range from the last clicked key, and
 * post-mousedown click/change events are suppressed to avoid double toggles.
 */
export function useDragSelect({
  orderedKeys,
  selectedKeys,
  onChangeSelected,
  disabled = false,
}: UseDragSelectOptions): UseDragSelectResult {
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const baseSelectedRef = useRef<Set<string>>(new Set());
  const suppressClickRef = useRef(false);
  const lastClickedKeyRef = useRef<string | null>(null);

  const endDrag = useCallback(() => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    // Keep click suppressed through the current mouseup -> click tick.
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("mouseup", endDrag);
      window.removeEventListener("blur", endDrag);
    };
  }, [isDragging, endDrag]);

  const toggle = useCallback(
    (key: string) => {
      const next = new Set(selectedKeys);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      lastClickedKeyRef.current = key;
      onChangeSelected(next);
    },
    [selectedKeys, onChangeSelected],
  );

  const getCellProps = useCallback(
    (key: string): DragSelectCellProps => ({
      onMouseDown: (e) => {
        if (disabled || e.button !== 0) return;
        // Prevent text selection and native checkbox toggle race.
        e.preventDefault();
        suppressClickRef.current = true;

        const lastKey = lastClickedKeyRef.current;
        if (
          e.shiftKey &&
          lastKey &&
          lastKey !== key &&
          orderedKeys.includes(lastKey)
        ) {
          const mode: DragSelectMode = selectedKeys.has(key)
            ? "deselect"
            : "select";
          onChangeSelected(
            applyMode(selectedKeys, rangeKeys(orderedKeys, lastKey, key), mode),
          );
          lastClickedKeyRef.current = key;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
          return;
        }

        const mode: DragSelectMode = selectedKeys.has(key)
          ? "deselect"
          : "select";
        const snapshot = new Set(selectedKeys);
        baseSelectedRef.current = snapshot;
        dragRef.current = { anchorKey: key, mode };
        setIsDragging(true);
        lastClickedKeyRef.current = key;
        onChangeSelected(applyMode(snapshot, [key], mode));
      },
      onClick: (e) => {
        e.stopPropagation();
        if (disabled || suppressClickRef.current) return;
        const lastKey = lastClickedKeyRef.current;
        if (
          e.shiftKey &&
          lastKey &&
          lastKey !== key &&
          orderedKeys.includes(lastKey)
        ) {
          const mode: DragSelectMode = selectedKeys.has(key)
            ? "deselect"
            : "select";
          onChangeSelected(
            applyMode(selectedKeys, rangeKeys(orderedKeys, lastKey, key), mode),
          );
          lastClickedKeyRef.current = key;
          return;
        }
        toggle(key);
      },
    }),
    [disabled, onChangeSelected, orderedKeys, selectedKeys, toggle],
  );

  const getRowProps = useCallback(
    (key: string): DragSelectRowProps => ({
      onMouseEnter: () => {
        const drag = dragRef.current;
        if (!drag) return;
        onChangeSelected(
          applyMode(
            baseSelectedRef.current,
            rangeKeys(orderedKeys, drag.anchorKey, key),
            drag.mode,
          ),
        );
      },
      onClickCapture: (e) => {
        if (suppressClickRef.current) {
          e.stopPropagation();
          e.preventDefault();
          suppressClickRef.current = false;
        }
      },
    }),
    [onChangeSelected, orderedKeys],
  );

  return { isDragging, getCellProps, getRowProps, toggle };
}
