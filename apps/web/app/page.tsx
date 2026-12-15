import { Suspense } from "react";
import { Hero } from "@/components/Hero";
import Navbar from "@/components/home/Nav";
import Footer from "@/components/home/Footer";

export default function Home() {
  return (
    <>
      <Hero
        navbar={
          <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
            <Navbar />
          </Suspense>
        }
      />
      <Footer />
    </>
  );
}
