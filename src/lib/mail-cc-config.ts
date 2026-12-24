"use client";

import { useSyncExternalStore } from "react";

export const MAIL_CC_STORAGE_KEY = "sur_mail_cc_list";

export const DEFAULT_MAIL_CC_LIST: readonly string[] = [
  "maccormackthomas@gmail.com",
  "alejoabdala5@gmail.com",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function normalizeMailCcList(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return [...DEFAULT_MAIL_CC_LIST];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    if (typeof item !== "string") continue;
    const normalized = item.trim().toLowerCase();
    if (!normalized || !isValidEmail(normalized) || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedList: string[] = [...DEFAULT_MAIL_CC_LIST];

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === MAIL_CC_STORAGE_KEY) {
      cachedRaw = null;
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getSnapshot(): string[] {
  if (typeof window === "undefined") {
    return cachedList;
  }
  try {
    const raw = window.localStorage.getItem(MAIL_CC_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedList;
    }
    cachedRaw = raw;
    if (raw === null) {
      cachedList = [...DEFAULT_MAIL_CC_LIST];
      return cachedList;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedList = normalizeMailCcList(parsed);
    return cachedList;
  } catch {
    return cachedList;
  }
}

const SERVER_SNAPSHOT: string[] = [...DEFAULT_MAIL_CC_LIST];

function getServerSnapshot(): string[] {
  return SERVER_SNAPSHOT;
}

export function getMailCcList(): string[] {
  if (typeof window === "undefined") {
    return [...DEFAULT_MAIL_CC_LIST];
  }
  return getSnapshot();
}

export function saveMailCcList(nextList: string[]): string[] {
  const normalized = normalizeMailCcList(nextList);
  const serialized = JSON.stringify(normalized);
  cachedRaw = serialized;
  cachedList = normalized;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MAIL_CC_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota or private mode errors
    }
  }
  notifyListeners();
  return normalized;
}

export function useMailCcList(): string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
