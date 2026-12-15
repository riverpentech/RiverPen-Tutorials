import { Suspense } from "react";
import type { ApiRow } from "@/files/api-shapes";
import Navbar from "@/components/home/Nav";
import { CoursesClient } from "@/components/home/CoursesClient";
import LoadingBlock from "@/components/shared/LoadingBlock";
import { normalizeCatalogCourses, normalizeCategories } from "@/files/catalog.functions";
import { serverApiRequest } from "@/lib/server-api";

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <main className="page-shell w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
      <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
        <Navbar />
      </Suspense>
      <Suspense fallback={<div className="mx-auto mt-10 max-w-[90rem]"><LoadingBlock label="Loading courses" /></div>}>
        <CatalogResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CatalogResults({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const initialSearch = {
    q: firstValue(params.q),
    category: firstValue(params.category),
    difficulty: firstValue(params.difficulty),
    price: firstValue(params.price),
    rating: firstValue(params.rating),
  };
  const query = new URLSearchParams({
    q: initialSearch.q,
    category: initialSearch.category,
    difficulty: initialSearch.difficulty,
    price: initialSearch.price,
    minRating: initialSearch.rating,
    limit: "24",
  });
  for (const key of ["q", "category", "difficulty", "price", "minRating"]) {
    if (!query.get(key)) query.delete(key);
  }

  const [courseResponse, categoryResponse] = await Promise.all([
    serverApiRequest(`catalog/courses?${query.toString()}`),
    serverApiRequest("catalog/categories"),
  ]);

  if (!courseResponse.ok) {
    throw new Error(`Could not load courses (${courseResponse.status}).`);
  }

  const [coursePayload, categoryPayload] = await Promise.all([
    courseResponse.json() as Promise<ApiRow>,
    categoryResponse.ok ? categoryResponse.json() as Promise<ApiRow[]> : Promise.resolve([]),
  ]);

  return (
    <CoursesClient
      initialCourses={normalizeCatalogCourses(coursePayload)}
      initialCategories={normalizeCategories(
        categoryPayload as Array<ApiRow & { id: string; name: string }>,
      )}
      initialSearch={initialSearch}
    />
  );
}
