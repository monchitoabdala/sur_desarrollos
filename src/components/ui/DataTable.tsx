"use client";

import React from "react";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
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
}: DataTableProps<T>) {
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

  return (
    <section
      className={`overflow-visible rounded-xl border border-[#e4e7ec] bg-white ${className}`}
    >
      <div className="overflow-x-auto rounded-t-xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3 whitespace-nowrap ${
                    col.align === "right"
                      ? "text-right"
                      : col.align === "center"
                        ? "text-center"
                        : "text-left"
                  } ${col.headerClassName ?? ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e7ec]">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-5 py-8 text-center text-sm text-[#667085]"
                >
                  {loadingText}
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-5 py-8 text-center text-sm text-[#667085]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              data.map((row, index) => (
                <tr
                  key={rowKey(row, index)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors hover:bg-[#f9fafb] ${
                    onRowClick ? "cursor-pointer" : ""
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-5 py-3 text-[#344054] ${
                        col.align === "right"
                          ? "text-right"
                          : col.align === "center"
                            ? "text-center"
                            : "text-left"
                      } ${col.className ?? ""}`}
                    >
                      {col.render(row, index)}
                    </td>
                  ))}
                </tr>
              ))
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
