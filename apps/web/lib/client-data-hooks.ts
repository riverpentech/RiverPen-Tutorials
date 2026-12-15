"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiRow } from "@/files/api-shapes";

type MutationOptions<TInput = ApiRow, TResult = unknown> = {
  mutationFn: (input: TInput) => Promise<TResult>;
  onSuccess?: (result: TResult, input: TInput) => void | Promise<void>;
  onError?: (error: Error, input: TInput) => void;
};

type QueryRecord = {
  key: unknown[];
  inputKey: string;
  data: unknown;
  error: Error | null;
  isLoading: boolean;
  requestId: number;
  dirty: boolean;
  listeners: Set<() => void>;
  refetch: () => Promise<unknown>;
};

const queryRecords = new Map<string, QueryRecord>();

export function useClientQuery<T, TInput = unknown>(
  fetcher: (input: TInput) => Promise<T>,
  key: unknown[],
  input?: TInput,
  options: { enabled?: boolean; refetchInterval?: number; initialData?: T } = {},
) {
  const cacheKey = JSON.stringify(key);
  const inputKey = JSON.stringify(input);
  const enabled = options.enabled !== false;
  const [, setRevision] = useState(0);
  const requestRef = useRef({ fetcher, input, key });

  useEffect(() => {
    requestRef.current = { fetcher, input, key };
  }, [fetcher, input, key]);

  useEffect(() => {
    const record = queryRecords.get(cacheKey) ?? {
      key: requestRef.current.key,
      inputKey,
      data: options.initialData,
      error: null,
      isLoading: enabled && options.initialData === undefined,
      requestId: 0,
      dirty: false,
      listeners: new Set<() => void>(),
      refetch: async () => undefined,
    };
    if (options.initialData !== undefined) {
      record.data = options.initialData;
      record.error = null;
      record.isLoading = false;
    }
    record.key = requestRef.current.key;
    const inputChanged = record.inputKey !== inputKey;
    record.inputKey = inputKey;
    record.refetch = async () => {
      if (!enabled) return record.data;
      const requestId = ++record.requestId;
      record.dirty = false;
      record.isLoading = true;
      record.error = null;
      record.listeners.forEach((listener) => listener());
      try {
        const request = requestRef.current;
        const data = await request.fetcher(request.input as TInput);
        if (record.requestId === requestId) record.data = data;
        return data;
      } catch (caught) {
        const error = caught instanceof Error ? caught : new Error("Request failed.");
        if (record.requestId === requestId) record.error = error;
        throw error;
      } finally {
        if (record.requestId === requestId) {
          record.isLoading = false;
          record.listeners.forEach((listener) => listener());
        }
      }
    };
    queryRecords.set(cacheKey, record);
    const listener = () => setRevision((revision) => revision + 1);
    record.listeners.add(listener);
    if (enabled && record.data === undefined && !record.isLoading) {
      record.isLoading = true;
    }
    if (enabled && (record.data === undefined || record.error || inputChanged || record.dirty)) {
      void record.refetch().catch(() => undefined);
    }
    const timer =
      enabled && options.refetchInterval
        ? window.setInterval(() => {
            void record.refetch().catch(() => undefined);
          }, options.refetchInterval)
        : undefined;
    return () => {
      record.listeners.delete(listener);
      if (record.listeners.size === 0) {
        record.requestId++;
        record.isLoading = false;
      }
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [cacheKey, inputKey, enabled, options.refetchInterval, options.initialData]);

  const record = queryRecords.get(cacheKey);
  return {
    data: (record?.data ?? options.initialData) as T | undefined,
    isLoading: enabled && record?.data === undefined && (record?.isLoading ?? options.initialData === undefined),
    error: record?.error ?? null,
    refetch: async () => {
      const current = queryRecords.get(cacheKey);
      return current?.refetch() as Promise<T | undefined>;
    },
  };
}

export function useQuery<T>({
  queryKey,
  queryFn,
  enabled,
}: {
  queryKey: unknown[];
  queryFn: () => Promise<T>;
  enabled?: boolean;
}) {
  return useClientQuery(queryFn, queryKey, undefined, { enabled });
}

export function useMutation<TInput = ApiRow, TResult = unknown>(options: MutationOptions<TInput, TResult>) {
  const [pendingCount, setPendingCount] = useState(0);

  const mutateAsync = async (input: TInput): Promise<TResult> => {
    setPendingCount((count) => count + 1);
    try {
      const result = await options.mutationFn(input);
      await options.onSuccess?.(result, input);
      return result;
    } catch (error) {
      const normalized =
        error instanceof Error ? error : new Error("Action failed.");
      options.onError?.(normalized, input);
      throw normalized;
    } finally {
      setPendingCount((count) => count - 1);
    }
  };

  return {
    mutate: (input?: TInput) => {
      void mutateAsync(input as TInput).catch(() => undefined);
    },
    mutateAsync,
    isPending: pendingCount > 0,
  };
}

export function useQueryClient() {
  return {
    invalidateQueries: ({ queryKey = [] }: { queryKey?: unknown[] } = {}) => {
      for (const record of queryRecords.values()) {
        const matches = queryKey.every(
          (item, index) => JSON.stringify(record.key[index]) === JSON.stringify(item),
        );
        if (matches) {
          record.dirty = true;
          if (record.listeners.size > 0) void record.refetch().catch(() => undefined);
        }
      }
    },
  };
}

