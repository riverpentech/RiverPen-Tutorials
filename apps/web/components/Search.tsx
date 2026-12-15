'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Search, X } from 'lucide-react';
import {
  listCourseSuggestions,
  type CourseSuggestion,
} from '@/files/catalog.functions';
import { DIFFICULTY_LABELS } from '@/lib/format';

type SearchCourse = CourseSuggestion;

interface SearchProps {
  placeholder?: string;
  idleTitle?: string;
  typingTitle?: string;
  onChange?: (query: string) => void;
  onSubmit?: (query: string) => void;
  onClear?: () => void;
  onSelect?: (course: SearchCourse) => void;
  value?: string;
  defaultValue?: string;
  className?: string;
}

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;
const SUGGESTION_CACHE_TTL_MS = 60_000;
const SUGGESTION_CACHE_MAX = 50;

const suggestionCache = new Map<
  string,
  { expires: number; items: SearchCourse[] }
>();

function getCachedSuggestions(key: string): SearchCourse[] | undefined {
  const entry = suggestionCache.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    suggestionCache.delete(key);
    return undefined;
  }
  return entry.items;
}

function setCachedSuggestions(key: string, items: SearchCourse[]) {
  if (suggestionCache.size >= SUGGESTION_CACHE_MAX) {
    const oldest = suggestionCache.keys().next().value;
    if (oldest !== undefined) suggestionCache.delete(oldest);
  }
  suggestionCache.set(key, {
    expires: Date.now() + SUGGESTION_CACHE_TTL_MS,
    items,
  });
}

function getDifficultyLabel(difficulty?: string) {
  if (!difficulty || !(difficulty in DIFFICULTY_LABELS)) return undefined;
  return DIFFICULTY_LABELS[difficulty as keyof typeof DIFFICULTY_LABELS];
}

export function RSearch({
  placeholder = 'Search courses, lessons, or topics...',
  idleTitle = 'Open any course to read the full curriculum before you enrol.',
  typingTitle = 'Searching catalog...',
  onChange,
  onSubmit,
  onClear,
  onSelect,
  value,
  defaultValue = '',
  className = '',
}: SearchProps) {
  const router = useRouter();
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const [uncontrolledQuery, setUncontrolledQuery] = useState(defaultValue);
  const query = value ?? uncontrolledQuery;
  const trimmedQuery = query.trim();
  const initialQuery = (value ?? defaultValue).trim();
  const [prevDefaultValue, setPrevDefaultValue] = useState(defaultValue);
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(Boolean(initialQuery));
  const [isSearching, setIsSearching] = useState(
    () => initialQuery.length >= MIN_QUERY_LENGTH,
  );
  const [results, setResults] = useState<SearchCourse[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const isTyping = isFocused && trimmedQuery.length > 0;
  const isActivelySearching = trimmedQuery.length >= MIN_QUERY_LENGTH && isSearching;
  const showPopover = isOpen && trimmedQuery.length > 0;

  const cancelPendingWork = () => {
    requestIdRef.current += 1;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    controllerRef.current?.abort();
    controllerRef.current = null;
  };

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !wrapperRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  // Keep the uncontrolled input in sync when the URL query changes
  // externally (back/forward navigation, clear-all filters).
  if (value === undefined && defaultValue !== prevDefaultValue) {
    const externalChange = defaultValue !== uncontrolledQuery;
    setPrevDefaultValue(defaultValue);
    if (externalChange) {
      setUncontrolledQuery(defaultValue);
      setResults([]);
      setActiveIndex(-1);
      setError(null);
      setIsSearching(defaultValue.trim().length >= MIN_QUERY_LENGTH);
      setIsOpen(Boolean(defaultValue.trim()));
    }
  }

  useEffect(() => {
    const searchQuery = trimmedQuery;
    if (searchQuery.length < MIN_QUERY_LENGTH) {
      return;
    }

    const cacheKey = searchQuery.toLowerCase();
    const cached = getCachedSuggestions(cacheKey);
    const delay = cached ? 0 : DEBOUNCE_MS;

    const requestId = ++requestIdRef.current;
    const timeout = setTimeout(async () => {
      timeoutRef.current = null;
      if (requestId !== requestIdRef.current) return;

      if (cached) {
        setResults(cached);
        setError(null);
        setActiveIndex(-1);
        setIsSearching(false);
        return;
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      setIsSearching(true);

      try {
        const items = await listCourseSuggestions(searchQuery, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setCachedSuggestions(cacheKey, items);
        setResults(items);
        setError(null);
        setActiveIndex(-1);
      } catch (caught) {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setResults([]);
        setError(
          caught instanceof Error
            ? caught.message
            : 'Unable to search courses right now.',
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setIsSearching(false);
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
  }, [trimmedQuery]);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      controllerRef.current?.abort();
    },
    [],
  );

  const handleQueryChange = (nextQuery: string) => {
    requestIdRef.current += 1;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setUncontrolledQuery(nextQuery);
    onChange?.(nextQuery);
    setResults([]);
    setActiveIndex(-1);
    setError(null);

    const next = nextQuery.trim();
    if (!next) {
      setIsOpen(false);
      setIsSearching(false);
      return;
    }

    setIsOpen(true);
    setIsSearching(next.length >= MIN_QUERY_LENGTH);
  };

  const closePopover = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const selectCourse = (course: SearchCourse) => {
    cancelPendingWork();
    closePopover();
    if (onSelect) {
      onSelect(course);
      return;
    }
    router.push(`/courses/${encodeURIComponent(course.slug)}`);
  };

  const commitSearch = (searchQuery: string) => {
    cancelPendingWork();
    closePopover();
    setIsSearching(false);
    if (onSubmit) {
      onSubmit(searchQuery);
    } else {
      router.push(`/courses?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeIndex >= 0 && results[activeIndex]) {
      selectCourse(results[activeIndex]);
      return;
    }

    const searchQuery = trimmedQuery;
    if (!searchQuery) return;
    commitSearch(searchQuery);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      closePopover();
      return;
    }
    if (event.key === 'ArrowDown' && trimmedQuery) {
      event.preventDefault();
      setIsOpen(true);
      if (results.length) {
        setActiveIndex((index) => (index + 1) % results.length);
      }
      return;
    }
    if (event.key === 'ArrowUp' && trimmedQuery) {
      event.preventDefault();
      setIsOpen(true);
      if (results.length) {
        setActiveIndex((index) =>
          index <= 0 ? results.length - 1 : index - 1,
        );
      }
    }
  };

  const handleClear = () => {
    cancelPendingWork();
    handleQueryChange('');
    onClear?.();
    inputRef.current?.focus();
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative z-30 flex w-full flex-col ${className}`}
    >
      <div
        className="relative mb-2 h-7 w-full overflow-hidden text-center"
        aria-live="polite"
      >
        <p
          className={`absolute inset-0 text-sm text-brand-lavender transition-transform duration-300 delay-100 sm:text-base ${
            !isFocused ? '-translate-y-full' : isTyping ? '-translate-y-full' : 'translate-y-0'
          }`}
        >
          {idleTitle}
        </p>
        <p
          className={`absolute inset-0 text-sm font-semibold transition-transform duration-300 delay-100 sm:text-base ${
            isTyping ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          {typingTitle}
        </p>
      </div>

      <div className="relative w-full max-w-2xl">
        <form
          role="search"
          onSubmit={handleSubmit}
          className="flex h-12 w-full items-center gap-2 rounded-xl border border-border bg-background p-1.5 shadow-sm transition-colors focus-within:border-brand-blue sm:h-14 sm:p-2"
        >
          <Search
            className="ml-2 h-5 w-5 shrink-0 text-brand-blue-soft"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder={placeholder}
            aria-label={placeholder}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showPopover}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
            }
            autoComplete="off"
            enterKeyHint="search"
            spellCheck={false}
            onFocus={() => {
              setIsFocused(true);
              if (trimmedQuery) setIsOpen(true);
            }}
            onBlur={() => setIsFocused(false)}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              handleQueryChange(event.target.value)
            }
            onKeyDown={handleKeyDown}
            className="h-full min-w-0 flex-1 bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none sm:text-base"
          />
          {isActivelySearching && (
            <LoaderCircle
              className="h-4 w-4 shrink-0 animate-spin text-brand-blue"
              aria-label="Searching"
            />
          )}
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={handleClear}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            aria-label="Search"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:px-4"
          >
            <Search className="h-4 w-4 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </button>
        </form>

        {showPopover && (
          <div
            className="absolute left-0 top-full z-50 mt-2 max-h-96 w-full overflow-y-auto rounded-xl border p-2 shadow-xl"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
            }}
          >
            {trimmedQuery.length < MIN_QUERY_LENGTH ? (
              <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                Keep typing to see suggestions
              </p>
            ) : isActivelySearching ? (
              <div
                className="space-y-2 p-2"
                role="status"
                aria-label="Loading course suggestions"
              >
                {Array.from({ length: 3 }, (_, index) => (
                  <div
                    key={index}
                    className="flex animate-pulse items-center gap-3 rounded-lg p-3"
                  >
                    <div className="h-10 w-10 rounded-md bg-muted" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-3 w-3/4 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                {error}
              </p>
            ) : (
              <>
                {results.length ? (
                  <ul id={listboxId} role="listbox" aria-label="Course suggestions">
                    {results.map((course, index) => {
                      const difficulty = getDifficultyLabel(course.difficulty);
                      return (
                        <li key={course.id}>
                          <button
                            type="button"
                            role="option"
                            id={`${listboxId}-option-${index}`}
                            aria-selected={activeIndex === index}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectCourse(course)}
                            onMouseEnter={() => setActiveIndex(index)}
                            className="w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted"
                            style={{
                              backgroundColor:
                                activeIndex === index
                                  ? 'color-mix(in srgb, var(--brand-blue) 12%, var(--surface-elevated))'
                                  : undefined,
                            }}
                          >
                            <span className="block truncate text-sm font-semibold">
                              {course.title}
                            </span>
                            <span className="mt-1 flex flex-wrap items-center gap-1.5">
                              {course.category_name && (
                                <span className="rounded-full border border-border px-2 py-0.5 text-[11px]">
                                  {course.category_name}
                                </span>
                              )}
                              {difficulty && (
                                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                                  {difficulty}
                                </span>
                              )}
                              {course.price === 0 && (
                                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                                  Free
                                </span>
                              )}
                              <span className="truncate text-xs text-muted-foreground">
                                {course.instructor_name}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                    No matching courses found
                  </p>
                )}
                <div className="mt-1 border-t border-border p-1">
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => commitSearch(trimmedQuery)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-primary transition-colors hover:bg-muted"
                  >
                    <span className="truncate">
                      Search all results for &ldquo;{trimmedQuery}&rdquo;
                    </span>
                    <Search className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
