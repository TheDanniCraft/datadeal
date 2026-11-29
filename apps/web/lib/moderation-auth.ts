import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { z } from "zod";
import type { Role } from "@datadeal/database";
import { auth } from "./auth";
import { database } from "./reports";
import { sameOrigin } from "./same-origin";

export type StaffCaller = {
  user: { id: string; email: string };
  role: Role | null;
};

/** The signed-in user and their role, or null when signed out. */
export async function moderationCaller(
  requestHeaders?: Headers,
): Promise<StaffCaller | null> {
  if (!auth || !database) return null;
  const session = await auth.api.getSession({
    headers: requestHeaders ?? (await headers()),
  });
  if (!session) return null;
  return {
    user: { id: session.user.id, email: session.user.email },
    role: await database.accountRole(session.user.id),
  };
}

/** Moderators and admins pass; admins only when `admin` is set. */
export function allowed(role: Role | null, admin = false) {
  return admin ? role === "admin" : role === "moderator" || role === "admin";
}

/** For admin pages: anyone without the role sees a plain 404. */
export async function requireStaffPage({ admin = false } = {}) {
  const caller = await moderationCaller();
  if (!caller || !allowed(caller.role, admin) || !database) notFound();
  return { ...caller, role: caller.role as Role, database };
}

const noStore = { "Cache-Control": "private, no-store" };

export function adminJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noStore });
}

/**
 * Runs an admin action: the caller must have the role (otherwise 404, so the
 * admin area isn't discoverable), the request must come from DataDeal's own
 * pages, and the JSON body must match `schema`.
 */
export async function staffAction<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  run: (
    input: z.infer<Schema>,
    caller: StaffCaller & {
      role: Role;
      database: NonNullable<typeof database>;
    },
  ) => Promise<Response>,
  { admin = false } = {},
) {
  const caller = await moderationCaller(request.headers);
  if (!caller || !allowed(caller.role, admin) || !database)
    return adminJson({ error: "Not found" }, 404);
  if (!sameOrigin(request)) return adminJson({ error: "Invalid origin" }, 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return adminJson({ error: "Invalid request" }, 400);
  return run(parsed.data, {
    ...caller,
    role: caller.role as Role,
    database,
  });
}
