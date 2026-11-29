import { randomUUID } from "node:crypto";
import type { TransactionSql } from "postgres";
import {
  browserScanFacts,
  browserScansAgree,
  type BrowserScanUpload,
} from "@datadeal/contracts/browser-scan";
import { applyReportPoints } from "./report-points";
import {
  blockedScanPoints,
  collectorCredibility,
  combinedCredibility,
  publishThreshold,
} from "./collector-trust";

/** @deprecated Use blockedScanPoints. */
export const volunteerScanPoints = blockedScanPoints;

/**
 * Pays a confirmed upload's owner once (the upload id is the ledger
 * reference) and records the amount on its work-mode job.
 */
export async function rewardBrowserUpload(
  tx: TransactionSql,
  uploadId: string,
  points = blockedScanPoints,
) {
  const [upload] = await tx<{ user_id: string; ignored: boolean }[]>`
    select user_id, ignored from browser_scan_uploads where id = ${uploadId}`;
  if (!upload || upload.ignored) return;
  await applyReportPoints(tx, {
    userId: upload.user_id,
    delta: points,
    operation: "volunteer_scan",
    referenceId: uploadId,
  });
  await tx`update volunteer_jobs set points = ${points} where upload_id = ${uploadId}`;
}

type Candidate = {
  id: string;
  user_id: string;
  device_id: string | null;
  network_hash: string | null;
  facts: unknown;
};

/** Independent of each other: another account, device and network. */
function independent(a: Candidate, b: Candidate) {
  return (
    a.user_id !== b.user_id &&
    (!a.device_id || !b.device_id || a.device_id !== b.device_id) &&
    (!a.network_hash || !b.network_hash || a.network_hash !== b.network_hash)
  );
}

/**
 * Stores a scan of a site that blocks the worker. The report is queued once
 * agreeing results from independent collectors (account, device and network
 * all differ) reach a combined credibility of `publishThreshold`, or at once
 * when `single` is set, for local development. Everyone who agreed is paid.
 * An ignored (untrusted or banned) collector's upload is kept but never
 * counts.
 */
export async function submitBrowserScanTx(
  tx: TransactionSql,
  userId: string,
  upload: BrowserScanUpload,
  single = false,
  collector: {
    deviceId?: string | null;
    networkHash?: string | null;
    ignored?: boolean;
  } = {},
) {
  const facts = browserScanFacts(upload);
  const mine: Candidate = {
    id: randomUUID(),
    user_id: userId,
    device_id: collector.deviceId ?? null,
    network_hash: collector.networkHash ?? null,
    facts,
  };
  const ignored = collector.ignored === true;
  await tx`insert into domains(name) values(${upload.domain}) on conflict do nothing`;
  const [recent] = await tx`select 1 from browser_scan_uploads
    where domain = ${upload.domain} and user_id = ${userId}
      and created_at > now() - interval '1 hour'`;
  if (recent) return { status: "duplicate" as const };
  await tx`insert into browser_scan_uploads(id, domain, user_id, payload, facts,
      device_id, network_hash, ignored)
    values(${mine.id}, ${upload.domain}, ${userId}, ${JSON.stringify(upload)}::text::jsonb,
      ${JSON.stringify(facts)}::text::jsonb, ${mine.device_id}, ${mine.network_hash}, ${ignored})`;
  // Quietly kept: the person sees "waiting", but it never confirms anything.
  if (ignored)
    return { status: "needs_confirmation" as const, uploadId: mine.id };
  const others = await tx<Candidate[]>`
    select id, user_id, device_id, network_hash, facts from browser_scan_uploads
    where domain = ${upload.domain} and user_id <> ${userId} and scan_id is null
      and not ignored and created_at > now() - interval '7 days'
    order by created_at desc limit 50`;
  // Agreeing results, each independent of every other one in the set.
  const agreeing: Candidate[] = [mine];
  for (const other of others)
    if (
      browserScansAgree(facts, other.facts as typeof facts) &&
      agreeing.every((member) => independent(member, other))
    )
      agreeing.push(other);
  const credibility: number[] = [];
  for (const member of agreeing)
    credibility.push(
      await collectorCredibility(tx, member.user_id, member.device_id),
    );
  const publish =
    single ||
    (agreeing.length >= 2 &&
      combinedCredibility(credibility) >= publishThreshold);
  if (!publish)
    return { status: "needs_confirmation" as const, uploadId: mine.id };
  const scanId = randomUUID();
  await tx`insert into scans(id, domain, state) values(${scanId}, ${upload.domain}, 'queued')`;
  await tx`insert into scan_jobs(scan_id, priority, upload_id) values(${scanId}, true, ${mine.id})`;
  const ids = agreeing.map((member) => member.id);
  await tx`update browser_scan_uploads set scan_id = ${scanId} where id = any(${ids})`;
  for (const id of ids) await rewardBrowserUpload(tx, id);
  await tx`update volunteer_jobs set outcome = 'accepted'
    where upload_id = any(${ids}) and outcome = 'pending'`;
  return {
    status: "queued" as const,
    scanId,
    uploadId: mine.id,
    matchedUploadId: agreeing[1]?.id,
  };
}
