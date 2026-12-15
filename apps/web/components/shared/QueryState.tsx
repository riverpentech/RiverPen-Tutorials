import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";

import EmptyState from "@/components/shared/EmptyState";
import LoadingBlock from "@/components/shared/LoadingBlock";
import { Button } from "@/components/ui/button";

type QueryStateProps = {
  isLoading?: boolean;
  error?: Error | null;
  /** Called when the user activates the retry action on an error state. */
  onRetry?: () => void;
  /** True when there is no data to display (empty result set or failed load). */
  isEmpty?: boolean;
  /** Rendered while loading and there is nothing to show yet. */
  loading?: ReactNode;
  /** Rendered when loaded successfully but the result set is empty. */
  empty?: ReactNode;
  /** Heading used by the default error state. */
  errorTitle?: string;
  /** Description used by the default error state. */
  errorDescription?: string;
  children: ReactNode;
};

/**
 * Uniform loading / error / empty wrapper for client query results.
 * Priority: error (when there is nothing to show) > loading > empty > children.
 */
export default function QueryState({
  isLoading = false,
  error = null,
  onRetry,
  isEmpty = false,
  loading,
  empty,
  errorTitle = "This could not be loaded",
  errorDescription = "The learning service returned an unexpected response. Please try again.",
  children,
}: QueryStateProps) {
  if (error && isEmpty) {
    return (
      <EmptyState
        variant="error"
        title={errorTitle}
        description={errorDescription}
        action={
          onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
              Try again
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (isLoading && isEmpty) {
    return <>{loading ?? <LoadingBlock label="Loading" />}</>;
  }

  if (isEmpty && !isLoading) {
    return <>{empty ?? null}</>;
  }

  return <>{children}</>;
}
