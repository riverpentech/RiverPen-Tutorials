"use client";

import { useCallback, useEffect, useState } from "react";

export function useApiQuery<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  enabled = true,
) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);
  const refetch = useCallback(async () => {
    if (!enabled) return undefined;
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetcher();
      setData(result);
      return result;
    } catch (err) {
      const normalized =
        err instanceof Error ? err : new Error("Request failed.");
      setError(normalized);
      return undefined;
    } finally {
      setIsLoading(false);
    }
  }, [enabled, fetcher]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setIsLoading(true);
      setError(null);
      try {
        const result = await fetcher();
        if (active) setData(result);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err : new Error("Request failed."));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, fetcher, ...deps]);

  return { data, isLoading: enabled && isLoading, error, refetch, setData };
}

export function useApiMutation<TInput, TResult>(
  mutator: (input: TInput) => Promise<TResult>,
  options?: {
    onSuccess?: (data: TResult, input: TInput) => void | Promise<void>;
    onError?: (error: Error, input: TInput) => void;
  },
) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutateAsync = useCallback(
    async (input: TInput): Promise<TResult> => {
      setIsPending(true);
      setError(null);
      try {
        const result = await mutator(input);
        await options?.onSuccess?.(result, input);
        return result;
      } catch (err) {
        const normalized =
          err instanceof Error ? err : new Error("Action failed.");
        setError(normalized);
        options?.onError?.(normalized, input);
        throw normalized;
      } finally {
        setIsPending(false);
      }
    },
    [mutator, options],
  );

  const mutate = useCallback(
    (input: TInput) => {
      void mutateAsync(input).catch(() => undefined);
    },
    [mutateAsync],
  );

  return { mutate, mutateAsync, isPending, error };
}
