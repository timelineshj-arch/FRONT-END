"use client";

import { useCallback, useEffect, useState } from "react";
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
    limit: 50,
    total: 0,
    totalPages: 1,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const fetchWorks = useCallback(async () => {
    if (!params.enabled) return;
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
        page: params.page,
        limit: 50,
      });
      setWorks(res.items);
      setMeta(res.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load works from server."));
    } finally {
      setIsLoaded(true);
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
        limit: 50,
      })
      .then((res) => {
        if (!active) return;
        setWorks(res.items);
        setMeta(res.meta);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load works from server."));
        }
      })
      .finally(() => {
        if (active) setIsLoaded(true);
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
      await fetchWorks();
      return created;
    },
    [fetchWorks]
  );

  const updateWork = useCallback(
    async (workId: string, input: CreateWorkInput): Promise<Work> => {
      const updated = await workService.update(workId, input);
      await fetchWorks();
      return updated;
    },
    [fetchWorks]
  );

  const completeWork = useCallback(
    async (workId: string): Promise<Work> => {
      const completed = await workService.complete(workId);
      await fetchWorks();
      return completed;
    },
    [fetchWorks]
  );

  const updateWorkStatus = useCallback(
    async (workId: string, status: WorkStatus): Promise<Work> => {
      const updated = await workService.updateStatus(workId, status);
      await fetchWorks();
      return updated;
    },
    [fetchWorks]
  );

  const deleteWork = useCallback(
    async (workId: string): Promise<void> => {
      await workService.remove(workId);
      await fetchWorks();
    },
    [fetchWorks]
  );

  return {
    works,
    companies,
    meta,
    isLoaded,
    error,
    reloadWorks: fetchWorks,
    reloadCompanies: loadCompanies,
    addWork,
    updateWork,
    completeWork,
    updateWorkStatus,
    deleteWork,
  };
}
