"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import CourseCard from "@/components/CourseCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listCategories, listCourses } from "@/files/catalog.functions";
import { useServerQuery } from "@/lib/legacy-api-compat";
import { DIFFICULTY_LABELS } from "@/lib/format";
import LoadingBlock from "@/components/shared/LoadingBlock";

export default function CoursesPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const search = {
    q: searchParams.get("q") || "",
    category: searchParams.get("category") || "",
    difficulty: searchParams.get("difficulty") || "",
    price: searchParams.get("price") || "",
    rating: searchParams.get("rating") || "",
  };
  const [term, setTerm] = useState(search.q);
  const query = {
    ...search,
    minRating: search.rating ? Number(search.rating) : undefined,
    limit: 24,
  };
  const { data: courses, isLoading } = useServerQuery(
    listCourses,
    ["catalog-courses", query],
    query,
  );
  const { data: categories = [] } = useServerQuery(
    listCategories,
    ["catalog-categories"],
  );

  const update = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`/courses${params.size ? `?${params}` : ""}`);
  };

  return (
    <div className="page-shell py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="eyebrow">Catalogue</p>
        <h1 className="mt-2 text-[32px] font-bold leading-tight sm:text-[40px]">Find your next course</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Filter by subject, level, rating and price. Open any course to read the full curriculum before you enrol.
        </p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          update({ q: term.trim() || undefined });
        }}
        className="mt-8 flex items-center gap-2 rounded-xl border border-border/80 bg-card p-1.5"
      >
        <span className="pl-2.5 text-muted-foreground">
          <Search className="h-4 w-4" />
        </span>
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search courses, topics or instructors"
          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
        <Button type="submit" size="sm">Search</Button>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-7">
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
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${search.category === category.slug ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"
                    }`}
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
  );
}