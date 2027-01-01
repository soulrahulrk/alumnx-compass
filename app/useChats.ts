import { useCallback, useEffect, useRef, useState } from "react";
import { compact, restore } from "../lib/history";
import type { Thread } from "../lib/types";

const key = "compass.v1";
const selected = key + ".selected";
const warning =
  "This tab cannot save chat history. Check browser storage before reloading.";

export function useChats(warn: (message: string) => void) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState("");
  const [temporary, setTemporary] = useState(false);
  const memory = useRef<Thread[]>([]);
  const unsaved = useRef(false);
  const current = useRef("");

  const select = useCallback((id: string) => {
    setActive(id);
    current.current = id;
    try {
      sessionStorage.setItem(selected, id);
    } catch {}
  }, []);

  const display = useCallback(
    (next: Thread[]) => {
      memory.current = next;
      setThreads(next);
      if (current.current && !next.some((t) => t.id === current.current))
        select("");
    },
    [select],
  );

  useEffect(() => {
    function refresh(initial = false) {
      if (unsaved.current) return;
      try {
        const next = restore(localStorage.getItem(key));
        display(next);
        if (initial) {
          let id: string | null = null;
          try {
            id = sessionStorage.getItem(selected);
          } catch {}
          select(
            id === ""
              ? ""
              : (next.find((t) => t.id === id)?.id ?? next[0]?.id ?? ""),
          );
        }
      } catch {
        unsaved.current = true;
        setTemporary(true);
        warn(warning);
      }
    }
    refresh(true);
    const changed = (event: StorageEvent) => {
      if (event.key === key || event.key === null) refresh();
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [display, select, warn]);

  // Apply just the current action to the latest stored chats. A write lock
  // also protects simultaneous read-modify-write operations across tabs.
  async function update(change: (previous: Thread[]) => Thread[]) {
    const commit = () => {
      let previous = memory.current;
      if (!unsaved.current) {
        try {
          previous = restore(localStorage.getItem(key));
        } catch {
          unsaved.current = true;
          setTemporary(true);
          warn(warning);
        }
      }
      const next = change(previous);
      if (!unsaved.current) {
        try {
          localStorage.setItem(key, compact(next));
        } catch {
          unsaved.current = true;
          setTemporary(true);
          warn(warning);
        }
      }
      display(next);
      return next;
    };
    if (navigator.locks) {
      try {
        return await navigator.locks.request(key, commit);
      } catch (e) {
        if (!(e instanceof DOMException)) throw e;
      }
    }
    return commit();
  }
  return { threads, active, select, update, temporary };
}
