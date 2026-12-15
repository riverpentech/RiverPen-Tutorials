import { z } from "zod";

export const PaymentStatusSchema = z.enum([
  "PENDING",
  "SUCCESSFUL",
  "FAILED",
  "CANCELLED",
  "EXPIRED",
  "REFUNDED",
]);

export const PaymentStatusResponseSchema = z.object({
  id: z.string().min(1),
  status: PaymentStatusSchema,
  amount: z.number().nonnegative().optional(),
  currency: z.string().length(3).optional(),
});

export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type PaymentStatusResponse = z.infer<typeof PaymentStatusResponseSchema>;
