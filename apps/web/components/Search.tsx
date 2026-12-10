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
import { listCourses } from '@/files/catalog.functions';
import { DIFFICULTY_LABELS } from '@/lib/format';

type SearchCourse = {
  id: string;
  slug: string;
  title: string;
  category_name?: string;
  difficulty?: string;
  instructor_name?: string;
};

interface SearchProps {
  placeholder?: string;
  idleTitle?: string;
  typingTitle?: string;
  onChange?: (query: string) => void;
  onSearch?: (query: string) => void;
  onSubmit?: (query: string) => void;
  onSelect?: (course: SearchCourse) => void;
  value?: string;
  defaultValue?: string;
  className?: string;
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
  onSearch,
  onSubmit,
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
  const onSearchRef = useRef(onSearch);

  const [uncontrolledQuery, setUncontrolledQuery] = useState(defaultValue);
  const query = value ?? uncontrolledQuery;
  const initialQuery = (value ?? defaultValue).trim();
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(Boolean(initialQuery));
  const [isSearching, setIsSearching] = useState(Boolean(initialQuery));
  const [results, setResults] = useState<SearchCourse[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const isTyping = isFocused && query.trim().length > 0;
  const isActivelySearching = Boolean(query.trim()) && isSearching;

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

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

  useEffect(() => {
    const searchQuery = query.trim();
    if (!searchQuery) return;

    const requestId = requestIdRef.current;
    const timeout = setTimeout(async () => {
      timeoutRef.current = null;
      const controller = new AbortController();
      controllerRef.current = controller;

      try {
        onSearchRef.current?.(searchQuery);
        const response = await listCourses(
          { q: searchQuery, limit: 6 },
          { signal: controller.signal },
        );
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setResults(response.items as SearchCourse[]);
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
    }, 300);
    timeoutRef.current = timeout;

    return () => {
      clearTimeout(timeout);
      if (timeoutRef.current === timeout) timeoutRef.current = null;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [query]);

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

    if (!nextQuery.trim()) {
      setIsOpen(false);
      setIsSearching(false);
      onSearchRef.current?.('');
      return;
    }

    setIsOpen(true);
    setIsSearching(true);
  };

  const selectCourse = (course: SearchCourse) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (onSelect) {
      onSelect(course);
      return;
    }
    router.push(`/courses/${encodeURIComponent(course.slug)}`);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeIndex >= 0 && results[activeIndex]) {
      selectCourse(results[activeIndex]);
      return;
    }

    const searchQuery = query.trim();
    if (!searchQuery) return;
    if (onSubmit) {
      onSubmit(searchQuery);
    } else {
      router.push(`/courses?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === 'ArrowDown' && query.trim()) {
      event.preventDefault();
      setIsOpen(true);
      if (results.length) {
        setActiveIndex((index) => (index + 1) % results.length);
      }
      return;
    }
    if (event.key === 'ArrowUp' && query.trim()) {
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
    handleQueryChange('');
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
            type="text"
            value={query}
            placeholder={placeholder}
            aria-label={placeholder}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen && Boolean(query.trim())}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
            }
            autoComplete="off"
            onFocus={() => {
              setIsFocused(true);
              if (query.trim()) setIsOpen(true);
            }}
            onBlur={() => setIsFocused(false)}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              handleQueryChange(event.target.value)
            }
            onKeyDown={handleKeyDown}
            className="h-full min-w-0 flex-1 bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground sm:text-base"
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
        </form>

        {isOpen && query.trim() && (
          <div
            className="absolute left-0 top-full z-50 mt-2 max-h-96 w-full overflow-y-auto rounded-xl border p-2 shadow-xl"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
            }}
          >
            {isActivelySearching ? (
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
            ) : results.length ? (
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
              <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                No matching courses found
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
