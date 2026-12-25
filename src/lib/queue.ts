"use client";

import { useSyncExternalStore } from "react";

export interface QueueItem {
  id: string;
  kind: "reply" | "email";
  store: string;
  title: string;
  target: string;
  url: string;
  subject?: string;
  text: string;
  status: "approved" | "sent";
  approvedAt: string;
  sentAt?: string;
}

const KEY = "growthpilot-queue-v1";
const listeners = new Set<() => void>();
let cache: QueueItem[] | null = null;
const EMPTY: QueueItem[] = [];

function load(): QueueItem[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as QueueItem[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function save(next: QueueItem[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be full or blocked (private mode); the queue still works for this visit.
  }
  listeners.forEach((l) => l());
}

export const queue = {
  upsert(item: QueueItem) {
    save([item, ...load().filter((i) => i.id !== item.id)]);
  },
  remove(id: string) {
    save(load().filter((i) => i.id !== id));
  },
  markSent(id: string) {
    save(load().map((i) => (i.id === id ? { ...i, status: "sent", sentAt: new Date().toISOString() } : i)));
  },
  clear(store: string) {
    save(load().filter((i) => i.store !== store));
  },
};

export function useQueue(): QueueItem[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    () => EMPTY,
  );
}

/** CSV with every cell quoted and spreadsheet formulas neutralised. */
export function toCsv(items: QueueItem[]): string {
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = [["type", "status", "where", "title", "link", "subject", "text", "approved_at", "sent_at"]];
  for (const i of items) rows.push([i.kind, i.status, i.target, i.title, i.url, i.subject ?? "", i.text, i.approvedAt, i.sentAt ?? ""]);
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
