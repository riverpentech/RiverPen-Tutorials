import { Suspense } from "react";
import Navbar from "@/components/home/Nav";
import { CoursesClient } from "@/components/home/CoursesClient";
import LoadingBlock from "@/components/shared/LoadingBlock";

export default function CoursesPage() {
  return (
    <div className="page-shell w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
      <Navbar />
      <Suspense fallback={<div className="mx-auto mt-10 max-w-[90rem]"><LoadingBlock label="Loading courses" /></div>}>
        <CoursesClient />
      </Suspense>
    </div>
  );
}