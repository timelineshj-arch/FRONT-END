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
import { WorksSectionsResponse, workService } from "@/services/work.service";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/services/api";
import { getTodayLocalDate } from "@/lib/date-utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

const PAGE_SIZE = 20;
const SECTION_PAGE_SIZE = 50;

function sortWorksDeterministic(
  list: Work[],
  dateDirection: "asc" | "desc" = "desc"
): Work[] {
  return [...list].sort((a, b) => {
    if (a.todoDate !== b.todoDate) {
      if (dateDirection === "asc") {
        return a.todoDate < b.todoDate ? -1 : 1;
      }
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

function matchesSectionFilters(
  work: Work,
  filters: WorkFilterState,
  debouncedSearch: string
): boolean {
  if (filters.companyId && work.companyId !== filters.companyId) {
    return false;
  }
  if (
    filters.completionStatus &&
    work.completionStatus !== filters.completionStatus
  ) {
    return false;
  }
  if (filters.status && work.status !== filters.status) {
    return false;
  }
  const q = debouncedSearch.trim().toLowerCase();
  if (q) {
    const matchTitle = (work.title ?? "").toLowerCase().includes(q);
    const matchDesc = work.description.toLowerCase().includes(q);
    const matchComp = work.companyName.toLowerCase().includes(q);
    if (!matchTitle && !matchDesc && !matchComp) return false;
  }
  return true;
}

function upsertIntoSections(
  prev: WorksSectionsResponse,
  work: Work,
  matches: boolean
): WorksSectionsResponse {
  const refDate = prev.referenceDate || getTodayLocalDate();

  const removeFromBucket = (bucket: { items: Work[]; total: number }) => {
    const hadItem = bucket.items.some((i) => i.id === work.id);
    if (!hadItem) return bucket;
    return {
      items: bucket.items.filter((i) => i.id !== work.id),
      total: Math.max(0, bucket.total - 1),
    };
  };

  let today = removeFromBucket(prev.today);
  let upcoming = removeFromBucket(prev.upcoming);
  let previous = removeFromBucket(prev.previous);

  if (!matches) {
    return { referenceDate: refDate, today, upcoming, previous };
  }

  if (work.todoDate === refDate) {
    today = {
      items: sortWorksDeterministic([...today.items, work], "desc"),
      total: today.total + 1,
    };
  } else if (work.todoDate > refDate) {
    upcoming = {
      items: sortWorksDeterministic([...upcoming.items, work], "asc"),
      total: upcoming.total + 1,
    };
  } else {
    previous = {
      items: sortWorksDeterministic([...previous.items, work], "desc"),
      total: previous.total + 1,
    };
  }

  return { referenceDate: refDate, today, upcoming, previous };
}

export function useWorks(params: {
  viewMode: DateViewMode;
  selectedDate: string;
  filters: WorkFilterState;
  page: number;
  enabled: boolean;
}) {
  const [works, setWorks] = useState<Work[]>([]);
  const [sections, setSections] = useState<WorksSectionsResponse>({
    referenceDate: "",
    today: { items: [], total: 0 },
    upcoming: { items: [], total: 0 },
    previous: { items: [], total: 0 },
  });
  const [upcomingLimit, setUpcomingLimit] = useState(SECTION_PAGE_SIZE);
  const [previousLimit, setPreviousLimit] = useState(SECTION_PAGE_SIZE);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadingMoreSection, setLoadingMoreSection] = useState<
    "upcoming" | "previous" | null
  >(null);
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
    setError(null);
    try {
      if (params.viewMode === "today") {
        const res = await workService.listSections({
          search: debouncedSearch || undefined,
          companyId: params.filters.companyId || undefined,
          completionStatus: params.filters.completionStatus || undefined,
          status: params.filters.status || undefined,
          todayLimit: 100,
          upcomingLimit,
          previousLimit,
        });
        if (seq !== requestSeqRef.current) return;
        setSections(res);
      } else {
        const loadedCount = Math.max(PAGE_SIZE, params.page * PAGE_SIZE);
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
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(getApiErrorMessage(err, "Unable to load works from server."));
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoaded(true);
        setIsLoadingMore(false);
        setLoadingMoreSection(null);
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
    previousLimit,
    upcomingLimit,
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

    if (params.viewMode === "today") {
      void workService
        .listSections({
          search: debouncedSearch || undefined,
          companyId: params.filters.companyId || undefined,
          completionStatus: params.filters.completionStatus || undefined,
          status: params.filters.status || undefined,
          todayLimit: 100,
          upcomingLimit,
          previousLimit,
        })
        .then((res) => {
          if (!active || seq !== requestSeqRef.current) return;
          setSections(res);
          setError(null);
        })
        .catch((err) => {
          if (active && seq === requestSeqRef.current) {
            setError(
              getApiErrorMessage(err, "Unable to load works from server.")
            );
          }
        })
        .finally(() => {
          if (active && seq === requestSeqRef.current) {
            setIsLoaded(true);
            setIsLoadingMore(false);
            setLoadingMoreSection(null);
          }
        });
    } else {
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
            setError(
              getApiErrorMessage(err, "Unable to load works from server.")
            );
          }
        })
        .finally(() => {
          if (active && seq === requestSeqRef.current) {
            setIsLoaded(true);
            setIsLoadingMore(false);
          }
        });
    }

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
    previousLimit,
    upcomingLimit,
  ]);

  const applyLocalWorkMutation = useCallback(
    (updated: Work) => {
      const matches = matchesSectionFilters(
        updated,
        params.filters,
        debouncedSearch
      );

      if (params.viewMode === "today") {
        setSections((prev) => upsertIntoSections(prev, updated, matches));
        return;
      }

      const matchesViewDate =
        params.viewMode === "date"
          ? updated.todoDate === activeSelectedDate
          : !params.filters.dateFilter ||
            updated.todoDate === params.filters.dateFilter;

      setWorks((prev) => {
        const without = prev.filter((item) => item.id !== updated.id);
        const nextList =
          matches && matchesViewDate ? [...without, updated] : without;
        return sortWorksDeterministic(nextList, "desc");
      });
    },
    [
      activeSelectedDate,
      debouncedSearch,
      params.filters,
      params.viewMode,
    ]
  );

  const addWork = useCallback(
    async (input: CreateWorkInput): Promise<Work> => {
      const created = await workService.create(input);
      applyLocalWorkMutation(created);
      return created;
    },
    [applyLocalWorkMutation]
  );

  const updateWork = useCallback(
    async (workId: string, input: CreateWorkInput): Promise<Work> => {
      const updated = await workService.update(workId, input);
      applyLocalWorkMutation(updated);
      return updated;
    },
    [applyLocalWorkMutation]
  );

  const completeWork = useCallback(
    async (workId: string): Promise<Work> => {
      const completed = await workService.complete(workId);
      applyLocalWorkMutation(completed);
      return completed;
    },
    [applyLocalWorkMutation]
  );

  const updateWorkStatus = useCallback(
    async (workId: string, status: WorkStatus): Promise<Work> => {
      const updated = await workService.updateStatus(workId, status);
      applyLocalWorkMutation(updated);
      return updated;
    },
    [applyLocalWorkMutation]
  );

  const deleteWork = useCallback(
    async (workId: string): Promise<void> => {
      await workService.remove(workId);
      if (params.viewMode === "today") {
        setSections((prev) => {
          const removeBucket = (bucket: { items: Work[]; total: number }) => {
            if (!bucket.items.some((i) => i.id === workId)) return bucket;
            return {
              items: bucket.items.filter((i) => i.id !== workId),
              total: Math.max(0, bucket.total - 1),
            };
          };
          return {
            referenceDate: prev.referenceDate,
            today: removeBucket(prev.today),
            upcoming: removeBucket(prev.upcoming),
            previous: removeBucket(prev.previous),
          };
        });
        return;
      }

      setWorks((prev) => prev.filter((item) => item.id !== workId));
      setMeta((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
      }));
    },
    [params.viewMode]
  );

  const loadMoreUpcoming = useCallback(() => {
    setLoadingMoreSection("upcoming");
    setUpcomingLimit((prev) => prev + SECTION_PAGE_SIZE);
  }, []);

  const loadMorePrevious = useCallback(() => {
    setLoadingMoreSection("previous");
    setPreviousLimit((prev) => prev + SECTION_PAGE_SIZE);
  }, []);

  const effectiveWorks =
    params.viewMode === "today" ? sections.today.items : works;
  const effectiveMeta: PaginationMeta =
    params.viewMode === "today"
      ? {
          page: 1,
          limit: 100,
          total: sections.today.total,
          totalPages: 1,
        }
      : meta;

  return {
    works: effectiveWorks,
    sections,
    companies,
    meta: effectiveMeta,
    isLoaded,
    isLoadingMore,
    loadingMoreSection,
    setIsLoadingMore,
    hasMore: params.viewMode !== "today" && params.page < meta.totalPages,
    error,
    reloadWorks: fetchWorksWindow,
    reloadCompanies: loadCompanies,
    loadMoreUpcoming,
    loadMorePrevious,
    addWork,
    updateWork,
    completeWork,
    updateWorkStatus,
    deleteWork,
  };
}
