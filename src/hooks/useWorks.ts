"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { CreateWorkInput, Work, WorkStatus } from "@/types/work";
import { loadWorksFromStorage, saveWorksToStorage } from "@/lib/storage";
import { getTodayLocalDate } from "@/lib/date-utils";
import {
  canTransitionStatus,
  createNewWork,
  extractUniqueCompanies,
  markWorkComplete,
  transitionWorkStatus,
} from "@/lib/work-utils";

interface ActionResult {
  ok: boolean;
  work?: Work;
  error?: string;
}

interface WorksStoreSnapshot {
  works: Work[];
  storageError: string | null;
  todayDate: string;
  isLoaded: boolean;
}

const SERVER_SNAPSHOT: WorksStoreSnapshot = {
  works: [],
  storageError: null,
  todayDate: "",
  isLoaded: false,
};

let clientSnapshot: WorksStoreSnapshot | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function ensureClientSnapshot(): WorksStoreSnapshot {
  if (clientSnapshot !== null) {
    return clientSnapshot;
  }
  const result = loadWorksFromStorage();
  clientSnapshot = {
    works: result.data,
    storageError: result.error,
    todayDate: getTodayLocalDate(),
    isLoaded: true,
  };
  return clientSnapshot;
}

function setClientSnapshot(next: WorksStoreSnapshot) {
  clientSnapshot = next;
  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key && !event.key.startsWith("timeline_work_track.")) {
      return;
    }
    const refreshed = loadWorksFromStorage();
    clientSnapshot = {
      works: refreshed.data,
      storageError: refreshed.error,
      todayDate: getTodayLocalDate(),
      isLoaded: true,
    };
    emitChange();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorageEvent);
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

function getSnapshot(): WorksStoreSnapshot {
  return ensureClientSnapshot();
}

function getServerSnapshot(): WorksStoreSnapshot {
  return SERVER_SNAPSHOT;
}

export function useWorks() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const companies = useMemo(
    () => extractUniqueCompanies(snapshot.works),
    [snapshot.works]
  );

  const addWork = useCallback((input: CreateWorkInput): ActionResult => {
    const current = ensureClientSnapshot();
    const newWork = createNewWork(input);
    const nextWorks = [newWork, ...current.works];
    const saved = saveWorksToStorage(nextWorks);

    setClientSnapshot({
      works: nextWorks,
      storageError: saved.error,
      todayDate: current.todayDate || getTodayLocalDate(),
      isLoaded: true,
    });

    return {
      ok: true,
      work: newWork,
      error: saved.error ?? undefined,
    };
  }, []);

  const completeWork = useCallback((workId: string): ActionResult => {
    const current = ensureClientSnapshot();
    const target = current.works.find((item) => item.id === workId);

    if (!target) {
      return { ok: false, error: "Work item could not be found." };
    }

    if (target.completionStatus === "complete") {
      return { ok: true, work: target };
    }

    const completedWork = markWorkComplete(target);
    const nextWorks = current.works.map((item) =>
      item.id === workId ? completedWork : item
    );
    const saved = saveWorksToStorage(nextWorks);

    setClientSnapshot({
      works: nextWorks,
      storageError: saved.error,
      todayDate: current.todayDate || getTodayLocalDate(),
      isLoaded: true,
    });

    return {
      ok: true,
      work: completedWork,
      error: saved.error ?? undefined,
    };
  }, []);

  const updateWorkStatus = useCallback(
    (workId: string, nextStatus: WorkStatus): ActionResult => {
      const current = ensureClientSnapshot();
      const target = current.works.find((item) => item.id === workId);

      if (!target) {
        return { ok: false, error: "Work item could not be found." };
      }

      if (target.completionStatus !== "complete") {
        return {
          ok: false,
          error: "Work must be marked Complete before updating status.",
        };
      }

      if (
        !canTransitionStatus(
          target.status,
          nextStatus,
          target.completionStatus
        )
      ) {
        return {
          ok: false,
          error: "This status transition is not permitted.",
        };
      }

      const updatedWork = transitionWorkStatus(target, nextStatus);
      const nextWorks = current.works.map((item) =>
        item.id === workId ? updatedWork : item
      );
      const saved = saveWorksToStorage(nextWorks);

      setClientSnapshot({
        works: nextWorks,
        storageError: saved.error,
        todayDate: current.todayDate || getTodayLocalDate(),
        isLoaded: true,
      });

      return {
        ok: true,
        work: updatedWork,
        error: saved.error ?? undefined,
      };
    },
    []
  );

  return {
    works: snapshot.works,
    companies,
    todayDate: snapshot.todayDate,
    isLoaded: snapshot.isLoaded,
    storageError: snapshot.storageError,
    addWork,
    completeWork,
    updateWorkStatus,
  };
}
