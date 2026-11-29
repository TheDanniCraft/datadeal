import type { Sql } from "postgres";
import type { Role } from "./moderation";

/** Read-only lookups for the admin area. */
export function moderationLookupStorage(sql: Sql) {
  return {
    /** The account with this email, if any (case-insensitive). */
    async userIdByEmail(email: string): Promise<string | null> {
      const [row] = await sql<{ id: string }[]>`
        select id from "user" where lower(email) = lower(${email.trim()}) limit 1`;
      return row?.id ?? null;
    },

    /** Everyone with a moderator or admin role. */
    async staffAccounts() {
      return sql<
        { userId: string; email: string; role: Role; grantedAt: string }[]
      >`select r.user_id as "userId", u.email, r.role, r.granted_at as "grantedAt"
        from account_roles r join "user" u on u.id = r.user_id
        order by r.role, u.email`;
    },
  };
}
