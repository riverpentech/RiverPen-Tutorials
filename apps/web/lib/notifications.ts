import { toast as sonnerToast, type ExternalToast } from "sonner";

const DEFAULT_DURATION = 4500;

const withDuration = (duration: number, options?: ExternalToast): ExternalToast => ({
  duration,
  ...options,
});

/** RiverPen notification entry point. Use dialogs for decisions users must make. */
export const toast = Object.assign(
  (message: string, options?: ExternalToast) =>
    sonnerToast(message, withDuration(DEFAULT_DURATION, options)),
  {
    success: (message: string, options?: ExternalToast) =>
      sonnerToast.success(message, withDuration(DEFAULT_DURATION, options)),
    info: (message: string, options?: ExternalToast) =>
      sonnerToast.info(message, withDuration(DEFAULT_DURATION, options)),
    warning: (message: string, options?: ExternalToast) =>
      sonnerToast.warning(message, withDuration(6000, options)),
    error: (message: string, options?: ExternalToast) =>
      sonnerToast.error(message, withDuration(6500, options)),
    loading: (message: string, options?: ExternalToast) =>
      sonnerToast.loading(message, { duration: Infinity, ...options }),
    promise: sonnerToast.promise,
    dismiss: sonnerToast.dismiss,
  },
);
