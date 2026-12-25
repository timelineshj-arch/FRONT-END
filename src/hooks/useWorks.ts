"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CreateWorkInput,
  DateViewMode,
  Work,
  WorkFilterState,
  WorkStatus,
} from "@/types/work";
import { CompanyOption, PaginationMeta } from "@/types/system";
import { workService } from "@/services/work.service";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

const PAGE_SIZE = 20;

function sortWorksDeterministic(list: Work[]): Work[] {
  return [...list].sort((a, b) => {
    if (a.todoDate !== b.todoDate) {
      return a.todoDate > b.todoDate ? -1 : 1;
    }
    if (a.completionStatus !== b.completionStatus) {
      return a.completionStatus === "pending" ? -1 : 1;
    }
    const aCreated = a.created_date ?? "";
    const bCreated = b.created_date ?? "";
    if (aCreated !== bCreated) {
      return aCreated > bCreated ? -1 : 1;
    }
    return a.id > b.id ? -1 : 1;
  });
}

function mergeUniqueWorks(existing: Work[], incoming: Work[]): Work[] {
  const seen = new Set<string>();
  const merged: Work[] = [];
  for (const item of existing) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function useWorks(params: {
  viewMode: DateViewMode;
  selectedDate: string;
  filters: WorkFilterState;
  page: number;
  enabled: boolean;
}) {
  const [works, setWorks] = useState<Work[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const debouncedSearch = useDebouncedValue(params.filters.search, 300);
  const activeSelectedDate =
    params.viewMode === "date" ? params.selectedDate : "";

  const loadCompanies = useCallback(async () => {
    try {
      const list = await companyService.getDropdown();
      setCompanies(list);
    } catch {
      // ignore if user lacks dropdown permission
    }
  }, []);

  const fetchWorksWindow = useCallback(async () => {
    if (!params.enabled) return;
    const seq = ++requestSeqRef.current;
    const loadedCount = Math.max(PAGE_SIZE, params.page * PAGE_SIZE);
    setError(null);
    try {
      const res = await workService.list({
        viewMode: params.viewMode,
        selectedDate: activeSelectedDate || undefined,
        search: debouncedSearch || undefined,
        companyId: params.filters.companyId || undefined,
        dateFilter: params.filters.dateFilter || undefined,
        completionStatus: params.filters.completionStatus || undefined,
        status: params.filters.status || undefined,
        page: 1,
        limit: loadedCount,
      });
      if (seq !== requestSeqRef.current) return;
      setWorks(res.items);
      setMeta({
        page: params.page,
        limit: PAGE_SIZE,
        total: res.meta.total,
        totalPages: Math.max(1, Math.ceil(res.meta.total / PAGE_SIZE)),
      });
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(getApiErrorMessage(err, "Unable to load works from server."));
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoaded(true);
        setIsLoadingMore(false);
      }
    }
  }, [
    activeSelectedDate,
    debouncedSearch,
    params.enabled,
    params.filters.companyId,
    params.filters.completionStatus,
    params.filters.dateFilter,
    params.filters.status,
    params.page,
    params.viewMode,
  ]);

  useEffect(() => {
    if (!params.enabled) return;
    let active = true;
    void companyService
      .getDropdown()
      .then((list) => {
        if (active) setCompanies(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [params.enabled]);

  useEffect(() => {
    if (!params.enabled) return;
    let active = true;
    const seq = ++requestSeqRef.current;

    void workService
      .list({
        viewMode: params.viewMode,
        selectedDate: activeSelectedDate || undefined,
        search: debouncedSearch || undefined,
        companyId: params.filters.companyId || undefined,
        dateFilter: params.filters.dateFilter || undefined,
        completionStatus: params.filters.completionStatus || undefined,
        status: params.filters.status || undefined,
        page: params.page,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        if (!active || seq !== requestSeqRef.current) return;
        setWorks((prev) =>
          params.page === 1 ? res.items : mergeUniqueWorks(prev, res.items)
        );
        setMeta(res.meta);
        setError(null);
      })
      .catch((err) => {
        if (active && seq === requestSeqRef.current) {
          setError(getApiErrorMessage(err, "Unable to load works from server."));
        }
      })
      .finally(() => {
        if (active && seq === requestSeqRef.current) {
          setIsLoaded(true);
          setIsLoadingMore(false);
        }
      });
    return () => {
      active = false;
    };
  }, [
    activeSelectedDate,
    debouncedSearch,
    params.enabled,
    params.filters.companyId,
    params.filters.completionStatus,
    params.filters.dateFilter,
    params.filters.status,
    params.page,
    params.viewMode,
  ]);

  const addWork = useCallback(
    async (input: CreateWorkInput): Promise<Work> => {
      const created = await workService.create(input);
      await fetchWorksWindow();
      return created;
    },
    [fetchWorksWindow]
  );

  const updateWork = useCallback(
    async (workId: string, input: CreateWorkInput): Promise<Work> => {
      const updated = await workService.update(workId, input);
      setWorks((prev) =>
        sortWorksDeterministic(
          prev.map((item) => (item.id === workId ? updated : item))
        )
      );
      return updated;
    },
    []
  );

  const completeWork = useCallback(
    async (workId: string): Promise<Work> => {
      const completed = await workService.complete(workId);
      setWorks((prev) => {
        const filtered =
          params.filters.completionStatus &&
          params.filters.completionStatus !== completed.completionStatus
            ? prev.filter((item) => item.id !== workId)
            : prev.map((item) => (item.id === workId ? completed : item));
        return sortWorksDeterministic(filtered);
      });
      return completed;
    },
    [params.filters.completionStatus]
  );

  const updateWorkStatus = useCallback(
    async (workId: string, status: WorkStatus): Promise<Work> => {
      const updated = await workService.updateStatus(workId, status);
      setWorks((prev) => {
        const filtered =
          params.filters.status && params.filters.status !== updated.status
            ? prev.filter((item) => item.id !== workId)
            : prev.map((item) => (item.id === workId ? updated : item));
        return sortWorksDeterministic(filtered);
      });
      return updated;
    },
    [params.filters.status]
  );

  const deleteWork = useCallback(async (workId: string): Promise<void> => {
    await workService.remove(workId);
    setWorks((prev) => prev.filter((item) => item.id !== workId));
    setMeta((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
    }));
  }, []);

  return {
    works,
    companies,
    meta,
    isLoaded,
    isLoadingMore,
    setIsLoadingMore,
    hasMore: params.page < meta.totalPages,
    error,
    reloadWorks: fetchWorksWindow,
    reloadCompanies: loadCompanies,
    addWork,
    updateWork,
    completeWork,
    updateWorkStatus,
    deleteWork,
  };
}
