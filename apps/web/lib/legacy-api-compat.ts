"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiRow } from "@/files/api-shapes";

type MutationOptions<TInput = ApiRow, TResult = unknown> = {
  mutationFn: (input: TInput) => Promise<TResult>;
  onSuccess?: (result: TResult, input: TInput) => void | Promise<void>;
  onError?: (error: Error, input: TInput) => void;
};

type QueryRecord = {
  key: unknown[];
  data: unknown;
  error: Error | null;
  isLoading: boolean;
  listeners: Set<() => void>;
  refetch: () => Promise<unknown>;
};

const queryRecords = new Map<string, QueryRecord>();

export function useServerQuery<T, TInput = unknown>(
  fetcher: (input: TInput) => Promise<T>,
  key: unknown[],
  input?: TInput,
  options: { enabled?: boolean; refetchInterval?: number } = {},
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
      data: undefined,
      error: null,
      isLoading: enabled,
      listeners: new Set<() => void>(),
      refetch: async () => undefined,
    };
    record.key = requestRef.current.key;
    record.refetch = async () => {
      if (!enabled) return record.data;
      record.isLoading = true;
      record.error = null;
      record.listeners.forEach((listener) => listener());
      try {
        const request = requestRef.current;
        record.data = await request.fetcher(request.input as TInput);
        return record.data;
      } catch (caught) {
        record.error =
          caught instanceof Error ? caught : new Error("Request failed.");
        throw record.error;
      } finally {
        record.isLoading = false;
        record.listeners.forEach((listener) => listener());
      }
    };
    queryRecords.set(cacheKey, record);
    const listener = () => setRevision((revision) => revision + 1);
    record.listeners.add(listener);
    if (enabled && record.data === undefined && !record.isLoading) {
      record.isLoading = true;
    }
    if (enabled && (record.data === undefined || record.error)) {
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
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [cacheKey, inputKey, enabled, options.refetchInterval]);

  const record = queryRecords.get(cacheKey);
  return {
    data: record?.data as T | undefined,
    isLoading: enabled && (record?.isLoading ?? true),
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
  return useServerQuery(queryFn, queryKey, undefined, { enabled });
}

export function useServerFn<TArgs extends unknown[], TResult>(
  fetcher: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  return fetcher;
}

export function useMutation<TInput = ApiRow, TResult = unknown>(options: MutationOptions<TInput, TResult>) {
  const [isPending, setIsPending] = useState(false);

  const mutateAsync = async (input: TInput): Promise<TResult> => {
    setIsPending(true);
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
      setIsPending(false);
    }
  };

  return {
    mutate: (input?: TInput) => {
      void mutateAsync(input as TInput).catch(() => undefined);
    },
    mutateAsync,
    isPending,
  };
}

export function useQueryClient() {
  return {
    invalidateQueries: ({ queryKey = [] }: { queryKey?: unknown[] } = {}) => {
      for (const record of queryRecords.values()) {
        const matches = queryKey.every(
          (item, index) => JSON.stringify(record.key[index]) === JSON.stringify(item),
        );
        if (matches) void record.refetch().catch(() => undefined);
      }
    },
  };
}

export function useNavigate() {
  const router = useRouter();
  return (options: string | { to: string; params?: Record<string, string> }) => {
    if (typeof options === "string") {
      router.push(options);
      return;
    }
    const destination = Object.entries(options.params ?? {}).reduce(
      (path, [key, value]) => path.replace(`$${key}`, encodeURIComponent(value)),
      options.to,
    );
    router.push(destination);
  };
}

Object.assign(globalThis, {
  useServerQuery,
  useQuery,
  useServerFn,
  useMutation,
  useQueryClient,
  useNavigate,
});
