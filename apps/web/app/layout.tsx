import type { Metadata } from "next";
import { Syne, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { AuthProvider } from "@/lib/auth-context";
import { Pointer } from "@/components/ui/pointer";

const playfairDisplayHeading = Playfair_Display({subsets:['latin'],variable:'--font-heading'});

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
      className={cn("h-full", "antialiased", syne.variable, "font-sans", playfairDisplayHeading.variable)}
    >
      <body className="min-h-full flex flex-col bg-background font-syne text-foreground antialiased ">
        <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
        >
            <Pointer>
              <div className="text-2xl">👆</div>
            </Pointer>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
