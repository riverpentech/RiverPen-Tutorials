"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import { toast } from "@/lib/notifications";
import {
  listAppUsers,
  listUserSuggestions,
  setUserRole,
  setUserStatus,
  type UserSuggestion,
} from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;
const SUGGESTION_CACHE_TTL_MS = 60_000;
const SUGGESTION_CACHE_MAX = 50;

const suggestionCache = new Map<
  string,
  { expires: number; items: UserSuggestion[] }
>();

function getCachedSuggestions(key: string): UserSuggestion[] | undefined {
  const entry = suggestionCache.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    suggestionCache.delete(key);
    return undefined;
  }
  return entry.items;
}

function setCachedSuggestions(key: string, items: UserSuggestion[]) {
  if (suggestionCache.size >= SUGGESTION_CACHE_MAX) {
    const oldest = suggestionCache.keys().next().value;
    if (oldest !== undefined) suggestionCache.delete(oldest);
  }
  suggestionCache.set(key, {
    expires: Date.now() + SUGGESTION_CACHE_TTL_MS,
    items,
  });
}

export default function UsersClient({ initialData }: { initialData: ApiRow[] }) {
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<UserSuggestion[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [suggesting, setSuggesting] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const listboxId = useId();
  const { data, isLoading, error, refetch } = useClientQuery(listAppUsers, ["admin-users", query], { q: query }, { initialData: query === "" ? initialData : undefined });
  const role = setUserRole;
  const status = setUserStatus;
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-users"] });

  const roleMutation = useMutation({
    mutationFn: (payload) => role({ data: payload }),
    onSuccess: () => { toast.success("Role updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The role could not be changed."),
  });

  const statusMutation = useMutation({
    mutationFn: (payload) => status({ data: payload }),
    onSuccess: () => { toast.success("Account status updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The account status could not be changed."),
  });

  const cancelSuggestionWork = () => {
    requestIdRef.current += 1;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    controllerRef.current?.abort();
    controllerRef.current = null;
  };

  useEffect(() => {
    const trimmed = term.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = getCachedSuggestions(cacheKey);
    const delay = cached ? 0 : DEBOUNCE_MS;

    const requestId = ++requestIdRef.current;
    const timeout = setTimeout(async () => {
      timeoutRef.current = null;
      if (requestId !== requestIdRef.current) return;

      if (cached) {
        setSuggestions(cached);
        setActiveSuggestion(-1);
        setSuggesting(false);
        return;
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      setSuggesting(true);
      try {
        const items = await listUserSuggestions(trimmed, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;
        setCachedSuggestions(cacheKey, items);
        setSuggestions(items);
        setActiveSuggestion(-1);
      } catch {
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;
        setSuggestions([]);
      } finally {
        if (requestId === requestIdRef.current) {
          setSuggesting(false);
          controllerRef.current = null;
        }
      }
    }, delay);
    timeoutRef.current = timeout;

    return () => {
      clearTimeout(timeout);
      if (timeoutRef.current === timeout) timeoutRef.current = null;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [term]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !searchRef.current?.contains(event.target)
      ) {
        setSuggestOpen(false);
        setActiveSuggestion(-1);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      controllerRef.current?.abort();
    },
    [],
  );

  const submitSearch = (value: string) => {
    cancelSuggestionWork();
    setSuggestOpen(false);
    setActiveSuggestion(-1);
    setQuery(value);
  };

  const applySuggestion = (suggestion: UserSuggestion) => {
    setTerm(suggestion.email);
    submitSearch(suggestion.email);
  };

  const handleTermChange = (value: string) => {
    cancelSuggestionWork();
    setTerm(value);
    setSuggestions([]);
    setActiveSuggestion(-1);
    if (value.trim()) {
      setSuggestOpen(true);
      setSuggesting(value.trim().length >= MIN_QUERY_LENGTH);
    } else {
      setSuggestOpen(false);
      setSuggesting(false);
    }
  };

  const handleClear = () => {
    cancelSuggestionWork();
    setTerm("");
    setQuery("");
    setSuggestions([]);
    setSuggestOpen(false);
    setActiveSuggestion(-1);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setSuggestOpen(false);
      setActiveSuggestion(-1);
      return;
    }
    if (!suggestOpen || !suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestion((index) =>
        index <= 0 ? suggestions.length - 1 : index - 1,
      );
    } else if (event.key === "Enter" && activeSuggestion >= 0) {
      event.preventDefault();
      const suggestion = suggestions[activeSuggestion];
      if (suggestion) applySuggestion(suggestion);
    }
  };

  const trimmedTerm = term.trim();
  const showSuggestPopover =
    suggestOpen && trimmedTerm.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Roles decide access to instructor and administrative surfaces. Instructor privileges are granted only through a verified application."
      />

      <div ref={searchRef} className="relative max-w-md">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch(term);
          }}
          className="flex items-center gap-2 rounded-xl border border-border/80 bg-card p-1.5"
        >
          <span className="pl-2 text-muted-foreground"><Search className="h-4 w-4" /></span>
          <Input
            value={term}
            onChange={(e) => handleTermChange(e.target.value)}
            onKeyDown={handleInputKeyDown}
            onFocus={() => {
              if (term.trim()) setSuggestOpen(true);
            }}
            placeholder="Search by name or email"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestPopover}
            aria-controls={listboxId}
            aria-activedescendant={
              activeSuggestion >= 0
                ? `${listboxId}-option-${activeSuggestion}`
                : undefined
            }
            className="border-0 bg-transparent shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {term && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={handleClear}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <Button type="submit" size="sm">Search</Button>
        </form>

        {showSuggestPopover && (
          <div className="absolute left-0 top-full z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-xl">
            {trimmedTerm.length < MIN_QUERY_LENGTH ? (
              <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                Keep typing to see suggestions
              </p>
            ) : suggesting ? (
              <div className="space-y-2 p-2" role="status" aria-label="Loading user suggestions">
                {Array.from({ length: 2 }, (_, index) => (
                  <div key={index} className="h-9 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : suggestions.length ? (
              <>
                <ul id={listboxId} role="listbox" aria-label="User suggestions">
                  {suggestions.map((suggestion, index) => (
                    <li key={suggestion.id}>
                      <button
                        type="button"
                        role="option"
                        id={`${listboxId}-option-${index}`}
                        aria-selected={activeSuggestion === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => applySuggestion(suggestion)}
                        onMouseEnter={() => setActiveSuggestion(index)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted ${
                          activeSuggestion === index ? "bg-muted" : ""
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {suggestion.fullName}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {suggestion.email}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {suggestion.role}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-1 border-t border-border p-1">
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => submitSearch(trimmedTerm)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-primary transition-colors hover:bg-muted"
                  >
                    <span className="truncate">
                      Search all results for &ldquo;{trimmedTerm}&rdquo;
                    </span>
                    <Search className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                  No matching users found
                </p>
                <div className="mt-1 border-t border-border p-1">
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => submitSearch(trimmedTerm)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-primary transition-colors hover:bg-muted"
                  >
                    <span className="truncate">
                      Search all results for &ldquo;{trimmedTerm}&rdquo;
                    </span>
                    <Search className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading users" />
      ) : error && !(data || []).length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Users could not be loaded"
        >
          {null}
        </QueryState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {(data || []).map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{user.full_name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                    {user.is_instructor && <span className="text-[10px] font-semibold uppercase text-success">Instructor</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(user.created_date)}</td>
                  <td className="px-4 py-3">
                    <Select
                      value={user.role}
                      onValueChange={(value) => roleMutation.mutate({ userId: user.id, role: value })}
                    >
                      <SelectTrigger className="h-8 w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student">Student</SelectItem>
                        <SelectItem value="instructor">Instructor</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={user.account_status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {user.account_status === "active" ? (
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ userId: user.id, status: "suspended" })}>
                          Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ userId: user.id, status: "active" })}>
                          Reactivate
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
