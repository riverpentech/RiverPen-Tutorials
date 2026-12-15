"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import CourseCard from "@/components/CourseCard";
import { Button } from "@/components/ui/button";
import { listCourses } from "@/files/catalog.functions";
import type { ApiRow } from "@/files/api-shapes";
import { useClientQuery } from "@/lib/client-data-hooks";
import { DIFFICULTY_LABELS } from "@/lib/format";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import { RSearch } from "@/components/Search";
import { Meteors } from "@/components/ui/meteors";

type Patch = Record<string, string | undefined>;

type FilterGroup = {
  key: "category" | "difficulty" | "price" | "rating";
  label: string;
  value: string;
  options: { label: string; value: string }[];
};

/* ------------------------------------------------------------------ */
/*  Mobile filter bar: four compact, animated dropdowns                */
/* ------------------------------------------------------------------ */
function MobileFilters({
  groups,
  onChange,
  onClear,
}: {
  groups: FilterGroup[];
  onChange: (patch: Patch) => void;
  onClear: () => void;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  // Close on outside tap and on Escape
  useEffect(() => {
    if (!openKey) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) setOpenKey(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKey(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openKey]);

  const activeCount = groups.filter((g) => g.value).length;

  return (
    <div className="lg:hidden">
      <div ref={rowRef} className="relative">
        {/* Triggers */}
        <div className="grid grid-cols-4 gap-2">
          {groups.map((group) => {
            const isOpen = openKey === group.key;
            const isActive = Boolean(group.value);
            return (
              <button
                key={group.key}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls={`${baseId}-${group.key}`}
                onClick={() => setOpenKey(isOpen ? null : group.key)}
                className={[
                  "relative flex h-9 min-w-0 items-center justify-between gap-1 rounded-full border px-3 text-xs font-medium",
                  "transition-all duration-200 ease-out active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                  isOpen
                    ? "border-foreground bg-foreground text-background shadow-sm"
                    : isActive
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted",
                ].join(" ")}
              >
                <span className="truncate">{group.label}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-300 ease-out motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                />
                {/* Active dot */}
                <span
                  aria-hidden
                  className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary transition-all duration-200 motion-reduce:transition-none ${isActive ? "scale-100 opacity-100" : "scale-0 opacity-0"}`}
                />
              </button>
            );
          })}
        </div>

        {/* Panels: stay mounted so they can animate in and out */}
        {groups.map((group) => {
          const isOpen = openKey === group.key;
          return (
            <div
              key={group.key}
              id={`${baseId}-${group.key}`}
              role="listbox"
              aria-label={group.label}
              aria-hidden={!isOpen}
              className={[
                "absolute inset-x-0 top-full z-30 mt-2 origin-top overflow-hidden rounded-2xl border border-border bg-background shadow-xl",
                "transition-[opacity,transform,visibility] duration-200 ease-out motion-reduce:transition-none",
                isOpen
                  ? "visible translate-y-0 scale-100 opacity-100"
                  : "pointer-events-none invisible -translate-y-2 scale-[0.97] opacity-0",
              ].join(" ")}
            >
              <div className="max-h-64 overflow-y-auto overscroll-contain p-1.5">
                {group.options.map((option, i) => {
                  const selected = group.value === option.value;
                  return (
                    <button
                      key={option.value || "__all"}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        onChange({ [group.key]: option.value || undefined });
                        setOpenKey(null);
                      }}
                      style={{ transitionDelay: isOpen ? `${40 + Math.min(i, 8) * 25}ms` : "0ms" }}
                      className={[
                        "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm",
                        "transition-[opacity,transform,background-color] duration-200 ease-out motion-reduce:transition-none",
                        isOpen ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
                        selected
                          ? "bg-primary/10 font-semibold text-foreground"
                          : "text-muted-foreground hover:bg-muted active:bg-muted",
                      ].join(" ")}
                    >
                      <span className="truncate">{option.label}</span>
                      <Check
                        className={`ml-2 h-4 w-4 shrink-0 text-primary transition-all duration-200 motion-reduce:transition-none ${selected ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Clear-all row: collapses smoothly when nothing is active */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${activeCount ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <button
            type="button"
            tabIndex={activeCount ? 0 : -1}
            onClick={() => {
              onClear();
              setOpenKey(null);
            }}
            className="mt-3 inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground active:scale-95"
          >
            <X className="h-3 w-3" />
            Clear {activeCount} {activeCount === 1 ? "filter" : "filters"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Client Catalog                                                     */
/* ------------------------------------------------------------------ */
type CatalogSearch = {
  q: string;
  category: string;
  difficulty: string;
  price: string;
  rating: string;
};

export function CoursesClient({
  initialCourses,
  initialCategories,
  initialSearch,
}: {
  initialCourses: ApiRow;
  initialCategories: ApiRow[];
  initialSearch: CatalogSearch;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const search = {
    q: searchParams.get("q") || "",
    category: searchParams.get("category") || "",
    difficulty: searchParams.get("difficulty") || "",
    price: searchParams.get("price") || "",
    rating: searchParams.get("rating") || "",
  };
  const query = {
    ...search,
    minRating: search.rating ? Number(search.rating) : undefined,
    limit: 24,
  };
  const matchesInitialQuery =
    JSON.stringify(query) ===
    JSON.stringify({
      ...initialSearch,
      minRating: initialSearch.rating ? Number(initialSearch.rating) : undefined,
      limit: 24,
    });
  const { data: queriedCourses, isLoading, error: queryError, refetch } = useClientQuery(
    listCourses,
    ["catalog-courses", query],
    query,
    { enabled: !matchesInitialQuery },
  );
  const courses = queriedCourses ?? (matchesInitialQuery ? initialCourses : undefined);
  const categories = initialCategories;

  const update = (patch: Patch, replace = false) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const url = `/courses${params.size ? `?${params}` : ""}`;
    if (replace) router.replace(url);
    else router.push(url);
  };

  const mobileGroups: FilterGroup[] = [
    {
      key: "category",
      label: "Subject",
      value: search.category,
      options: [
        { label: "All subjects", value: "" },
        ...categories.map((c) => ({ label: c.name, value: c.slug })),
      ],
    },
    {
      key: "difficulty",
      label: "Level",
      value: search.difficulty,
      options: [
        { label: "Any level", value: "" },
        ...["beginner", "intermediate", "advanced"].map((v) => ({
          label: DIFFICULTY_LABELS[v],
          value: v,
        })),
      ],
    },
    {
      key: "price",
      label: "Price",
      value: search.price,
      options: [
        { label: "Any price", value: "" },
        { label: "Free", value: "free" },
        { label: "Paid", value: "paid" },
      ],
    },
    {
      key: "rating",
      label: "Rating",
      value: search.rating,
      options: [
        { label: "Any rating", value: "" },
        { label: "4.5+ stars", value: "4.5" },
        { label: "4+ stars", value: "4" },
      ],
    },
  ];

  return (
    <>
      <Meteors />
      <div className="mx-auto w-full max-w-[90rem]">
        <div className="max-w-3xl">
          <h1 className="mt-2 text-[32px] font-bold leading-tight sm:text-[40px] lg:text-5xl">
            Find your next course
          </h1>
        </div>

        <RSearch
          defaultValue={search.q}
          onSubmit={(value) => update({ q: value || undefined })}
          onClear={() => update({ q: undefined }, true)}
          placeholder="Search courses, skills, or topics..."
          idleTitle="Search the catalog by course, subject, or instructor."
          typingTitle="Open any course to read the full curriculum before you enrol."
          className="mt-7 max-w-2xl items-start"
        />

        <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8 xl:gap-12">
          {/* Mobile / tablet: four compact dropdowns */}
          <MobileFilters
            groups={mobileGroups}
            onChange={(patch) => update(patch)}
            onClear={() =>
              update({ category: undefined, difficulty: undefined, price: undefined, rating: undefined })
            }
          />

          {/* Desktop: original sidebar, unchanged */}
          <aside className="hidden space-y-7 lg:block">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </p>

            <div>
              <p className="eyebrow">Subject</p>
              <div className="mt-3 space-y-1">
                <button
                  type="button"
                  onClick={() => update({ category: undefined })}
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${!search.category ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"}`}
                >
                  All subjects
                </button>
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => update({ category: category.slug })}
                    className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${search.category === category.slug ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"}`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Level</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["beginner", "intermediate", "advanced"].map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={search.difficulty === value ? "default" : "outline"}
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => update({ difficulty: search.difficulty === value ? undefined : value })}
                  >
                    {DIFFICULTY_LABELS[value]}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Price</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[["all", undefined], ["free", "free"], ["paid", "paid"]].map(([label, value]) => (
                  <Button
                    key={label}
                    type="button"
                    size="sm"
                    variant={(search.price || undefined) === value ? "default" : "outline"}
                    className="h-7 rounded-full px-3 text-xs capitalize"
                    onClick={() => update({ price: value })}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Rating</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["4.5", "4"].map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={search.rating === value ? "default" : "outline"}
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => update({ rating: search.rating === value ? undefined : value })}
                  >
                    {value}+ stars
                  </Button>
                ))}
              </div>
            </div>
          </aside>

          <div>
            <p className="text-sm text-muted-foreground">
              {courses?.items?.length ?? 0} {(courses?.items?.length ?? 0) === 1 ? "course" : "courses"}
            </p>

            {isLoading ? (
              <div className="mt-6"><LoadingBlock label="Loading courses" /></div>
            ) : queryError && !courses?.items?.length ? (
              <div className="mt-6">
                <QueryState
                  isEmpty
                  error={queryError}
                  onRetry={() => void refetch().catch(() => undefined)}
                  errorTitle="Courses could not be loaded"
                >
                  {null}
                </QueryState>
              </div>
            ) : !courses?.items?.length ? (
              <div className="mt-6 rounded-xl border border-dashed border-border p-12 text-center">
                <p className="font-heading text-lg font-bold">No courses match those filters</p>
                <p className="mt-2 text-sm text-muted-foreground">Try a different subject, level or price range.</p>
              </div>
            ) : (
              <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {courses.items.map((course) => (
                  <CourseCard key={course.id} course={course} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
