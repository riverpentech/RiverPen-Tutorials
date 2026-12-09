import Image from "next/image";
import Link from "next/link";
import Navabar from "@/components/home/Nav";

export default function Page() {

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-x-clip">
      <Navabar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 py-10 sm:py-16 lg:py-20 flex items-center">

      </main>
    </div>
  );
}
