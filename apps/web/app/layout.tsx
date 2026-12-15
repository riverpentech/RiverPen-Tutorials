import type { Metadata } from "next";
import { Syne } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "@/components/ui/sonner";

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: "variable",
});

export const metadata: Metadata = {
  title: "RiverPen Tutorials",
  description: "RiverPen learning management system",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", syne.variable, "font-sans")}
    >
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground antialiased">
        <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
        >
          <AuthProvider>
            {children}
            <Toaster position="bottom-right" closeButton visibleToasts={4} expand={false} duration={4500} />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
