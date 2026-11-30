"use client";

import { useCallback, useSyncExternalStore } from "react";
import { allLessons } from "./data";

export type LessonStatus = "completed" | "active" | "available" | "locked";

const KEY = "parsian-learnery:progress:v1";
const SEED = ["m1l1", "m1l2"];

type State = { completed: string[]; entered: boolean };

let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as State) : { completed: SEED, entered: false };
  } catch {
    cache = { completed: SEED, entered: false };
  }
  return cache;
}

function write(next: State) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — keep in-memory state */
  }
  listeners.forEach((l) => l());
}

const SERVER: State = { completed: SEED, entered: false };

export function useProgress() {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => SERVER,
  );

  const completed = new Set(state.completed);
  const activeIdx = allLessons.findIndex((l) => !completed.has(l.id));
  const active = activeIdx === -1 ? null : allLessons[activeIdx];

  const statusOf = useCallback(
    (lessonId: string): LessonStatus => {
      if (completed.has(lessonId)) return "completed";
      if (active && lessonId === active.id) return "active";
      const lesson = allLessons.find((l) => l.id === lessonId);
      if (!lesson || !active) return "available";
      const modOrder = (id: string) => Number(id.slice(1));
      return modOrder(lesson.moduleId) > modOrder(active.moduleId) ? "locked" : "available";
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  const complete = useCallback((lessonId: string) => {
    const s = read();
    if (s.completed.includes(lessonId)) return;
    write({ ...s, completed: [...s.completed, lessonId] });
  }, []);

  const markEntered = useCallback(() => {
    const s = read();
    if (!s.entered) write({ ...s, entered: true });
  }, []);

  const reset = useCallback(() => write({ completed: SEED, entered: true }), []);

  return {
    completed,
    active,
    entered: state.entered,
    percent: Math.round((completed.size / allLessons.length) * 100),
    statusOf,
    complete,
    markEntered,
    reset,
  };
}
