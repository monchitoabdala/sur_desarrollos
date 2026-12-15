"use client";

import React, {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  GripVertical,
  RotateCcw,
} from "lucide-react";
import { useDragSelect } from "@/hooks/useDragSelect";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  headerAddon?: React.ReactNode;
  headerReplace?: React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
  /** Optional accessor used for client-side sorting (and to mark a column as sortable). */
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  /** Whether this column can be dragged to reorder. Defaults to true when column reorder is enabled and stickyRight is false. */
  draggable?: boolean;
  /** Pins the column to the right edge of the scroll container. */
  stickyRight?: boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  loadingText?: string;
  emptyText?: string;
  page?: number;
  pageSize?: number;
  totalItems?: number;
  onPageChange?: (page: number) => void;
  className?: string;

  // Sorting (controlled or uncontrolled)
  sortKey?: string | null;
  sortDir?: SortDirection;
  onSortChange?: (key: string | null, dir: SortDirection) => void;

  // Draggable columns & localStorage persistence
  storageKey?: string;
  enableColumnReorder?: boolean;
  onResetColumns?: () => void;
  toolbar?: React.ReactNode;

  // Multi-row & drag selection
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
}

const STORAGE_PREFIX = "sur_table_cols_";

const colOrderListeners = new Set<() => void>();
const colOrderCache = new Map<
  string,
  { raw: string | null; parsed: string[] | null }
>();

function notifyColOrderChange() {
  for (const listener of colOrderListeners) {
    listener();
  }
}

function getColOrderSnapshot(fullKey: string | null): string[] | null {
  if (!fullKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(fullKey);
    const cached = colOrderCache.get(fullKey);
    if (cached && cached.raw === raw) {
      return cached.parsed;
    }
    if (!raw) {
      colOrderCache.set(fullKey, { raw, parsed: null });
      return null;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const parsed =
      Array.isArray(parsedJson) &&
      parsedJson.every((item): item is string => typeof item === "string")
        ? parsedJson
        : null;
    colOrderCache.set(fullKey, { raw, parsed });
    return parsed;
  } catch {
    return null;
  }
}

function getColOrderServerSnapshot(): string[] | null {
  return null;
}

function getPageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  if (currentPage > 3) pages.push("ellipsis");
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);
  for (let p = windowStart; p <= windowEnd; p++) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

function compareSortValues(
  a: string | number | boolean,
  b: string | number | boolean,
): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  if (typeof a === "boolean" && typeof b === "boolean") {
    return Number(a) - Number(b);
  }
  return String(a).localeCompare(String(b), "es", { numeric: true });
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  loading = false,
  loadingText = "Cargando registros...",
  emptyText = "No se encontraron registros con los filtros actuales.",
  page,
  pageSize = 20,
  totalItems,
  onPageChange,
  className = "",
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSortChange,
  storageKey,
  enableColumnReorder,
  onResetColumns,
  toolbar,
  selectable = false,
  selectedKeys: controlledSelectedKeys,
  onSelectionChange,
}: DataTableProps<T>) {
  // --- Sorting state ---
  const [internalSortKey, setInternalSortKey] = useState<string | null>(null);
  const [internalSortDir, setInternalSortDir] = useState<SortDirection>("asc");

  const isControlledSort = typeof onSortChange === "function";
  const activeSortKey = isControlledSort
    ? (controlledSortKey ?? null)
    : internalSortKey;
  const activeSortDir: SortDirection = isControlledSort
    ? (controlledSortDir ?? "asc")
    : internalSortDir;

  const handleSort = useCallback(
    (key: string) => {
      let nextKey: string | null = key;
      let nextDir: SortDirection = "asc";
      if (activeSortKey !== key) {
        nextKey = key;
        nextDir = "asc";
      } else if (activeSortDir === "asc") {
        nextKey = key;
        nextDir = "desc";
      } else {
        nextKey = null;
        nextDir = "asc";
      }

      if (onSortChange) {
        onSortChange(nextKey, nextDir);
      } else {
        setInternalSortKey(nextKey);
        setInternalSortDir(nextDir);
      }
    },
    [activeSortDir, activeSortKey, onSortChange],
  );

  // --- Column reordering & localStorage persistence (SSR-safe) ---
  const isReorderEnabled = enableColumnReorder ?? Boolean(storageKey);
  const fullStorageKey = storageKey ? `${STORAGE_PREFIX}${storageKey}` : null;

  const subscribeColOrder = useCallback(
    (callback: () => void) => {
      colOrderListeners.add(callback);
      const handleStorage = (event: StorageEvent) => {
        if (event.key === fullStorageKey) {
          callback();
        }
      };
      window.addEventListener("storage", handleStorage);
      return () => {
        colOrderListeners.delete(callback);
        window.removeEventListener("storage", handleStorage);
      };
    },
    [fullStorageKey],
  );

  const getSnapshot = useCallback(
    () => getColOrderSnapshot(fullStorageKey),
    [fullStorageKey],
  );

  const persistedOrder = useSyncExternalStore(
    subscribeColOrder,
    getSnapshot,
    getColOrderServerSnapshot,
  );
  const [ephemeralOrder, setEphemeralOrder] = useState<string[] | null>(null);
  const storedOrder = fullStorageKey ? persistedOrder : ephemeralOrder;

  const [draggedColKey, setDraggedColKey] = useState<string | null>(null);
  const [dragOverColKey, setDragOverColKey] = useState<string | null>(null);

  const isColDraggable = useCallback(
    (col: DataTableColumn<T>) =>
      isReorderEnabled && (col.draggable ?? !col.stickyRight),
    [isReorderEnabled],
  );

  const orderedColumns = useMemo(() => {
    if (!isReorderEnabled || !storedOrder || storedOrder.length === 0) {
      return columns;
    }
    const draggableCols = columns.filter(isColDraggable);
    const colByKey = new Map(draggableCols.map((c) => [c.key, c]));
    const orderedDraggable: DataTableColumn<T>[] = [];
    const seen = new Set<string>();

    for (const key of storedOrder) {
      const col = colByKey.get(key);
      if (col && !seen.has(key)) {
        orderedDraggable.push(col);
        seen.add(key);
      }
    }
    for (const col of draggableCols) {
      if (!seen.has(col.key)) {
        orderedDraggable.push(col);
      }
    }

    let dragIdx = 0;
    return columns.map((col) =>
      isColDraggable(col) ? orderedDraggable[dragIdx++] : col,
    );
  }, [columns, isColDraggable, isReorderEnabled, storedOrder]);

  const hasCustomColumnOrder = useMemo(
    () =>
      isReorderEnabled &&
      orderedColumns.some((col, idx) => col.key !== columns[idx]?.key),
    [columns, isReorderEnabled, orderedColumns],
  );

  const reorderColumns = useCallback(
    (sourceKey: string, targetKey: string) => {
      if (sourceKey === targetKey) return;
      const currentDraggableKeys = orderedColumns
        .filter(isColDraggable)
        .map((c) => c.key);
      const fromIndex = currentDraggableKeys.indexOf(sourceKey);
      const toIndex = currentDraggableKeys.indexOf(targetKey);
      if (fromIndex === -1 || toIndex === -1) return;

      const next = [...currentDraggableKeys];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);

      if (fullStorageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(fullStorageKey, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        notifyColOrderChange();
      } else {
        setEphemeralOrder(next);
      }
    },
    [fullStorageKey, isColDraggable, orderedColumns],
  );

  const handleResetColumns = useCallback(() => {
    if (fullStorageKey && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(fullStorageKey);
      } catch {
        // ignore storage errors
      }
      notifyColOrderChange();
    } else {
      setEphemeralOrder(null);
    }
    onResetColumns?.();
  }, [fullStorageKey, onResetColumns]);

  // --- Client-side sorting when onSortChange is not provided ---
  const sortedData = useMemo(() => {
    if (isControlledSort || !activeSortKey) return data;
    const sortCol = columns.find((c) => c.key === activeSortKey);
    if (!sortCol?.sortValue) return data;

    const getVal = sortCol.sortValue;
    const dir = activeSortDir === "asc" ? 1 : -1;
    return [...data].sort((rowA, rowB) => {
      const va = getVal(rowA);
      const vb = getVal(rowB);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return compareSortValues(va, vb) * dir;
    });
  }, [activeSortDir, activeSortKey, columns, data, isControlledSort]);

  // --- Multi-row & drag selection ---
  const [internalSelectedKeys, setInternalSelectedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const isControlledSelection =
    controlledSelectedKeys !== undefined &&
    typeof onSelectionChange === "function";
  const activeSelectedKeys = isControlledSelection
    ? controlledSelectedKeys
    : internalSelectedKeys;
  const handleSelectionChange = useCallback(
    (next: Set<string>) => {
      if (onSelectionChange) {
        onSelectionChange(next);
      } else {
        setInternalSelectedKeys(next);
      }
    },
    [onSelectionChange],
  );

  const orderedRowKeys = useMemo(
    () => sortedData.map((row, idx) => rowKey(row, idx)),
    [rowKey, sortedData],
  );

  const {
    isDragging: isDragSelecting,
    getCellProps: getDragCellProps,
    getRowProps: getDragRowProps,
  } = useDragSelect({
    orderedKeys: orderedRowKeys,
    selectedKeys: activeSelectedKeys,
    onChangeSelected: handleSelectionChange,
    disabled: !selectable || loading || sortedData.length === 0,
  });

  const selectedVisibleCount = useMemo(
    () =>
      selectable
        ? orderedRowKeys.reduce(
            (acc, key) => (activeSelectedKeys.has(key) ? acc + 1 : acc),
            0,
          )
        : 0,
    [activeSelectedKeys, orderedRowKeys, selectable],
  );

  const allSelected =
    selectable &&
    orderedRowKeys.length > 0 &&
    selectedVisibleCount === orderedRowKeys.length;
  const someSelected =
    selectable &&
    selectedVisibleCount > 0 &&
    selectedVisibleCount < orderedRowKeys.length;

  const toggleSelectAll = useCallback(() => {
    if (!selectable || orderedRowKeys.length === 0) return;
    const next = new Set(activeSelectedKeys);
    if (allSelected) {
      for (const key of orderedRowKeys) next.delete(key);
    } else {
      for (const key of orderedRowKeys) next.add(key);
    }
    handleSelectionChange(next);
  }, [
    activeSelectedKeys,
    allSelected,
    handleSelectionChange,
    orderedRowKeys,
    selectable,
  ]);

  // --- Pagination ---
  const showPagination =
    typeof page === "number" &&
    typeof totalItems === "number" &&
    typeof onPageChange === "function";

  const totalPages = showPagination
    ? Math.max(1, Math.ceil(totalItems / pageSize))
    : 1;
  const currentPage = showPagination
    ? Math.min(Math.max(1, page), totalPages)
    : 1;
  const start =
    showPagination && totalItems > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const end = showPagination
    ? Math.min(currentPage * pageSize, totalItems)
    : 0;

  const showTopBar = Boolean(toolbar) || hasCustomColumnOrder;
  const totalColSpan = orderedColumns.length + (selectable ? 1 : 0);

  return (
    <section
      className={`overflow-visible rounded-xl border border-[#e4e7ec] bg-white ${className}`}
    >
      {showTopBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#e4e7ec] bg-white px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
          {hasCustomColumnOrder && (
            <button
              type="button"
              onClick={handleResetColumns}
              title="Restablecer orden de columnas"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#667085] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restablecer columnas</span>
            </button>
          )}
        </div>
      )}

      <div
        className={`overflow-x-auto ${!showTopBar ? "rounded-t-xl" : ""} ${
          !showPagination ? "rounded-b-xl" : ""
        }`}
      >
        <table
          className={`w-full text-left text-sm ${
            isDragSelecting ? "select-none" : ""
          }`}
        >
          <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={toggleSelectAll}
                    aria-label="Seleccionar todos los registros"
                    className="h-4 w-4 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                  />
                </th>
              )}
              {orderedColumns.map((col) => {
                const draggable = isColDraggable(col);
                const sortable = Boolean(col.sortValue);
                const isDragOver =
                  draggable &&
                  dragOverColKey === col.key &&
                  draggedColKey !== col.key;
                const isDragging = draggable && draggedColKey === col.key;
                const isSorted = activeSortKey === col.key;

                const alignClass =
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                      ? "text-center"
                      : "text-left";
                const flexJustify =
                  col.align === "right"
                    ? "justify-end"
                    : col.align === "center"
                      ? "justify-center"
                      : "justify-start";

                return (
                  <th
                    key={col.key}
                    draggable={draggable || undefined}
                    onDragStart={
                      draggable
                        ? (e) => {
                            setDraggedColKey(col.key);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", col.key);
                          }
                        : undefined
                    }
                    onDragOver={
                      draggable
                        ? (e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (
                              draggedColKey &&
                              draggedColKey !== col.key &&
                              dragOverColKey !== col.key
                            ) {
                              setDragOverColKey(col.key);
                            }
                          }
                        : undefined
                    }
                    onDragLeave={
                      draggable
                        ? () => {
                            if (dragOverColKey === col.key) {
                              setDragOverColKey(null);
                            }
                          }
                        : undefined
                    }
                    onDrop={
                      draggable
                        ? (e) => {
                            e.preventDefault();
                            const source =
                              draggedColKey ??
                              e.dataTransfer.getData("text/plain");
                            if (source) {
                              reorderColumns(source, col.key);
                            }
                            setDraggedColKey(null);
                            setDragOverColKey(null);
                          }
                        : undefined
                    }
                    onDragEnd={
                      draggable
                        ? () => {
                            setDraggedColKey(null);
                            setDragOverColKey(null);
                          }
                        : undefined
                    }
                    aria-sort={
                      sortable
                        ? isSorted
                          ? activeSortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                    className={`px-5 py-3 whitespace-nowrap ${alignClass} ${
                      draggable
                        ? "group/th cursor-grab transition-colors active:cursor-grabbing"
                        : ""
                    } ${
                      col.stickyRight
                        ? "sticky right-0 z-10 border-l border-[#f2f4f7] bg-[#f9fafb] shadow-[-4px_0_8px_-6px_rgba(16,24,40,0.08)]"
                        : ""
                    } ${
                      isDragOver
                        ? "bg-[#ecf3ff]/70 ring-1 ring-inset ring-[#465fff]/30"
                        : ""
                    } ${isDragging ? "opacity-50" : ""} ${
                      col.headerClassName ?? ""
                    }`}
                  >
                    {draggable || sortable || col.headerAddon || col.headerReplace ? (
                      <div className={`relative flex items-center gap-1.5 ${flexJustify}`}>
                        {draggable && (
                          <GripVertical
                            aria-hidden="true"
                            className={`pointer-events-none h-3 w-3 shrink-0 text-[#98a2b3] opacity-0 transition-opacity group-hover/th:opacity-100 ${
                              col.align === "right"
                                ? "mr-1"
                                : "absolute -left-3.5 top-1/2 -translate-y-1/2"
                            }`}
                          />
                        )}
                        {col.headerReplace ? (
                          col.headerReplace
                        ) : sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className={`group inline-flex cursor-pointer items-center gap-1 select-none transition-colors hover:text-[#101828] ${
                              col.align === "right" ? "flex-row-reverse" : ""
                            }`}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              activeSortDir === "asc" ? (
                                <ArrowUp className="h-3 w-3 shrink-0 text-[#465fff]" />
                              ) : (
                                <ArrowDown className="h-3 w-3 shrink-0 text-[#465fff]" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 shrink-0 text-[#98a2b3] opacity-0 transition-opacity group-hover:opacity-100" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                        {col.headerAddon}
                      </div>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e7ec]">
            {loading ? (
              <tr>
                <td
                  colSpan={totalColSpan}
                  className="px-5 py-8 text-center text-sm text-[#667085]"
                >
                  {loadingText}
                </td>
              </tr>
            ) : sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={totalColSpan}
                  className="px-5 py-8 text-center text-sm text-[#667085]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              sortedData.map((row, index) => {
                const key = rowKey(row, index);
                const isSelected = selectable && activeSelectedKeys.has(key);
                const dragRowProps = selectable ? getDragRowProps(key) : {};
                const dragCellProps = selectable ? getDragCellProps(key) : {};

                return (
                  <tr
                    key={key}
                    {...dragRowProps}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`group transition-colors ${
                      isSelected
                        ? "bg-[#f5f8ff] hover:bg-[#eff4ff]"
                        : "hover:bg-[#f9fafb]"
                    } ${onRowClick ? "cursor-pointer" : ""}`}
                  >
                    {selectable && (
                      <td {...dragCellProps} className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          aria-label={`Seleccionar fila ${index + 1}`}
                          className="h-4 w-4 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                        />
                      </td>
                    )}
                    {orderedColumns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-5 py-3 text-[#344054] ${
                          col.align === "right"
                            ? "text-right"
                            : col.align === "center"
                              ? "text-center"
                              : "text-left"
                        } ${
                          col.stickyRight
                            ? `sticky right-0 z-10 border-l border-[#f2f4f7] shadow-[-4px_0_8px_-6px_rgba(16,24,40,0.08)] transition-colors ${
                                isSelected
                                  ? "bg-[#f5f8ff] group-hover:bg-[#eff4ff]"
                                  : "bg-white group-hover:bg-[#f9fafb]"
                              }`
                            : ""
                        } ${col.className ?? ""}`}
                      >
                        {col.render(row, index)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showPagination && (
        <div className="flex flex-col gap-2 rounded-b-xl border-t border-[#e4e7ec] bg-white px-5 py-3 text-xs text-[#667085] sm:flex-row sm:items-center sm:justify-between">
          <span>
            {totalItems === 0
              ? "Mostrando 0 de 0"
              : `Mostrando ${start}–${end} de ${totalItems}`}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Anterior
            </button>

            {getPageNumbers(currentPage, totalPages).map((item, idx) =>
              item === "ellipsis" ? (
                <span key={`ellipsis-${idx}`} className="px-1.5 text-[#667085]">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-current={item === currentPage ? "page" : undefined}
                  className={`min-w-7 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                    item === currentPage
                      ? "border-[#465fff] bg-[#ecf3ff] text-[#465fff]"
                      : "border-[#e4e7ec] bg-white text-[#344054] hover:bg-[#f9fafb]"
                  }`}
                >
                  {item}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
