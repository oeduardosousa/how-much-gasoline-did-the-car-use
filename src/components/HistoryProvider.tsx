"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addEntry, HISTORY_KEY, parseHistory, removeEntry, type HistoryEntry } from "@/lib/history/history";

type HistoryApi = {
  entries: HistoryEntry[];
  /** False until localStorage has been read, so the count does not flash 0. */
  ready: boolean;
  /** False when the browser refuses storage (private mode, quota). */
  persistent: boolean;
  add: (entry: HistoryEntry) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const HistoryContext = createContext<HistoryApi | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [persistent, setPersistent] = useState(true);

  useEffect(() => {
    let list: HistoryEntry[] = [];
    let readable = true;
    try {
      list = parseHistory(window.localStorage.getItem(HISTORY_KEY));
    } catch {
      readable = false;
    }
    // Browser storage can only be read after mount; this effect is the sync point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntries(list);
    setPersistent(readable);
    setReady(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === HISTORY_KEY) setEntries(parseHistory(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const write = useCallback((next: HistoryEntry[]) => {
    setEntries(next);
    try {
      if (next.length === 0) window.localStorage.removeItem(HISTORY_KEY);
      else window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setPersistent(true);
    } catch {
      setPersistent(false);
    }
  }, []);

  const api = useMemo<HistoryApi>(
    () => ({
      entries,
      ready,
      persistent,
      add: (entry) => write(addEntry(entries, entry)),
      remove: (id) => write(removeEntry(entries, id)),
      clear: () => write([]),
    }),
    [entries, ready, persistent, write],
  );

  return <HistoryContext.Provider value={api}>{children}</HistoryContext.Provider>;
}

export function useHistory(): HistoryApi {
  const api = useContext(HistoryContext);
  if (!api) throw new Error("useHistory outside HistoryProvider");
  return api;
}
