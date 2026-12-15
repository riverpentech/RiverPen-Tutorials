"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react"

const surfaceVariants = [
  "data-[type=success]:border-emerald-200/80 data-[type=success]:bg-emerald-50 data-[type=success]:text-emerald-600",
  "dark:data-[type=success]:border-emerald-500/30 dark:data-[type=success]:bg-emerald-950/75 dark:data-[type=success]:text-emerald-300",
  "data-[type=info]:border-sky-200/80 data-[type=info]:bg-sky-50 data-[type=info]:text-sky-600",
  "dark:data-[type=info]:border-sky-500/30 dark:data-[type=info]:bg-sky-950/75 dark:data-[type=info]:text-sky-300",
  "data-[type=warning]:border-amber-200/80 data-[type=warning]:bg-amber-50 data-[type=warning]:text-amber-600",
  "dark:data-[type=warning]:border-amber-500/30 dark:data-[type=warning]:bg-amber-950/75 dark:data-[type=warning]:text-amber-300",
  "data-[type=error]:border-red-200/80 data-[type=error]:bg-red-50 data-[type=error]:text-red-600",
  "dark:data-[type=error]:border-red-500/30 dark:data-[type=error]:bg-red-950/75 dark:data-[type=error]:text-red-300",
].join(" ")

const badge =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full [&>svg]:h-4 [&>svg]:w-4 [&>svg]:stroke-[2.5]"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="bottom-right"
      closeButton
      visibleToasts={4}
      expand={false}
      duration={4500}
      gap={10}
      containerAriaLabel="Notifications"
      icons={{
        success: (
          <span
            className={`${badge} bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300`}
          >
            <CircleCheckIcon />
          </span>
        ),
        info: (
          <span
            className={`${badge} bg-sky-500/15 text-sky-600 dark:bg-sky-400/20 dark:text-sky-300`}
          >
            <InfoIcon />
          </span>
        ),
        warning: (
          <span
            className={`${badge} bg-amber-500/20 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300`}
          >
            <TriangleAlertIcon />
          </span>
        ),
        error: (
          <span
            className={`${badge} bg-red-500/15 text-red-600 dark:bg-red-400/20 dark:text-red-300`}
          >
            <OctagonXIcon />
          </span>
        ),
        loading: (
          <span
            className={`${badge} bg-muted text-muted-foreground`}
          >
            <Loader2Icon className="animate-spin" />
          </span>
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: [
            "group flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-sm text-foreground shadow-sm",
            surfaceVariants,
          ].join(" "),
          icon: "flex shrink-0 items-center justify-center",
          content: "flex min-w-0 flex-1 flex-col",
          title: "font-medium leading-snug",
          description: "mt-0.5 text-xs leading-snug opacity-85",
          actionButton:
            "shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-inherit underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
          closeButton:
            "order-last -mr-1 ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-inherit opacity-60 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40 [&>svg]:h-4 [&>svg]:w-4",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
