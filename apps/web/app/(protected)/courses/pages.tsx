import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import CourseCard from "@/components/CourseCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listCategories, listCourses } from "@/files/catalog.functions";
import { DIFFICULTY_LABELS } from "@/lib/format";
import LoadingBlock from "@/components/shared/LoadingBlock";

const pick = (value) => (typeof value === "string" && value ? value : undefined);

export const Route = createFileRoute("/_site/courses/")({
  validateSearch: (search) => ({
    q: pick(search.q),
    category: pick(search.category),
    difficulty: pick(search.difficulty),
    price: pick(search.price),
    rating: pick(search.rating),
  }),
  loaderDeps: ({ search }) => ({
    q: search.q,
    category: search.category,
    difficulty: search.difficulty,
    price: search.price,
    rating: search.rating,
  }),
  loader: async ({ deps }) => {
    const [courses, categories] = await Promise.all([
      listCourses({
        data: {
          ...(deps.q ? { q: deps.q } : {}),
          ...(deps.category ? { category: deps.category } : {}),
          ...(deps.difficulty ? { difficulty: deps.difficulty } : {}),
          ...(deps.price ? { price: deps.price } : {}),
          ...(deps.rating ? { minRating: Number(deps.rating) } : {}),
          limit: 12,
        },
      }),
      listCategories({ data: {} }),
    ]);
    return { courses, categories };
  },
  head: () => ({
    meta: [
      { title: "Course catalogue — RiverPen Tutorials" },
      { name: "description", content: "Browse and filter RiverPen Tutorials courses by subject, level, rating and price." },
    ],
  }),
  component: CoursesPage,
});

function CoursesPage() {
  const { courses, categories } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [term, setTerm] = useState(search.q || "");

  const update = (patch) =>
    navigate({
      to: "/courses",
      search: (previous) => ({ ...previous, ...patch }),
    });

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
                  onClick={() => update({ category: category.name })}
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${search.category === category.name ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"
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
            {courses.items.length} {courses.items.length === 1 ? "course" : "courses"}
            {courses.hasMore ? " (more available — narrow your filters)" : ""}
          </p>

          {!courses.items.length ? (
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