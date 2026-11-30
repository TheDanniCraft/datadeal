import { randomUUID } from "node:crypto";
import type { Sql } from "postgres";
import { logModeration } from "./collector-trust";

export type ScanProblemKind =
  "consent_control_missed" | "consent_choice_failed";

/** What the scanner saw, for whoever investigates. */
export type ScanProblemDetails = {
  /** Choices it could not make: "accepted", "rejected". */
  scenarios: string[];
  /** How each failed: control_unavailable, inconclusive. */
  outcomes: Record<string, string>;
  /** The banner it saw on the first visit, if any. */
  banner?: { frameUrl: string; text: string; buttons: string[] };
  homepage: string;
};

/** A problem dismissed this recently is not filed again. */
const dismissedFor = "90 days";

export function scanProblemStorage(sql: Sql) {
  return {
    /** Files or counts up the open problem for this domain and kind. */
    async reportScanProblem(input: {
      scanId: string;
      domain: string;
      kind: ScanProblemKind;
      details: ScanProblemDetails;
    }) {
      const details = JSON.stringify(input.details);
      const [dismissed] = await sql`
        select 1 from scan_problems
        where domain = ${input.domain} and kind = ${input.kind}
          and status = 'dismissed' and decided_at > now() - ${dismissedFor}::interval`;
      if (dismissed) return false;
      await sql`
        insert into scan_problems(id, scan_id, domain, kind, details)
        values(${randomUUID()}, ${input.scanId}, ${input.domain}, ${input.kind},
          ${details}::text::jsonb)
        on conflict (domain, kind) where status = 'open' do update set
          scan_id = excluded.scan_id, details = excluded.details,
          occurrences = scan_problems.occurrences + 1, last_seen_at = now()`;
      return true;
    },

    async scanProblems() {
      return sql<
        {
          id: string;
          scanId: string | null;
          domain: string;
          kind: ScanProblemKind;
          details: ScanProblemDetails;
          occurrences: number;
          lastSeenAt: string;
        }[]
      >`select id, scan_id as "scanId", domain, kind, details, occurrences,
          last_seen_at as "lastSeenAt"
        from scan_problems where status = 'open'
        order by last_seen_at desc limit 100`;
    },

    /** Fixed: the scanner was improved. Dismissed: nothing to fix here. */
    async decideScanProblem(
      actor: string,
      id: string,
      status: "fixed" | "dismissed",
    ) {
      return sql.begin(async (tx) => {
        const [row] = await tx<{ domain: string }[]>`
          update scan_problems set status = ${status}, decided_at = now(),
            decided_by = ${actor}
          where id = ${id} and status = 'open' returning domain`;
        if (!row) return false;
        await logModeration(tx, {
          actor,
          action:
            status === "fixed" ? "fix_scan_problem" : "dismiss_scan_problem",
          target: "domain:" + row.domain,
        });
        return true;
      });
    },
  };
}
