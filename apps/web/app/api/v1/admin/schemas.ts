import { z } from "zod";

/** A moderator's reason for a ban or withdrawal: required, kept in the log. */
export const reason = z.string().trim().min(1).max(500);
/** The account an action is about, by id or by email. */
export const account = z.union([
  z.object({ userId: z.string().min(1).max(100) }),
  z.object({ email: z.email().max(320) }),
]);
