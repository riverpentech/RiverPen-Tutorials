import { z } from "zod";

export const UserRoleSchema = z.enum(["STUDENT", "INSTRUCTOR", "ADMIN"]);
export const AccountStatusSchema = z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]);

export const PublicUserSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
  fullName: z.string(),
  role: UserRoleSchema,
  accountStatus: AccountStatusSchema.optional(),
});

export type UserRole = z.infer<typeof UserRoleSchema>;
export type PublicUser = z.infer<typeof PublicUserSchema>;
