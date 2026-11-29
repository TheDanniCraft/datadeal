import { z } from "zod";
import { browserScanUpload } from "@datadeal/contracts/browser-scan";
import { database } from "../../../../../../../lib/reports";
import { singleBrowserScan } from "../../../../../../../lib/same-origin";
import { volunteerCaller } from "../../../../../../../lib/volunteer-auth";

const body = z.union([
  z.object({ upload: browserScanUpload }),
  // The browser could not measure the site; the job is released.
  z.object({ skipped: z.literal(true) }),
]);

/** The measured result of an assigned work-mode job. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const caller = await volunteerCaller(request);
  if ("error" in caller)
    return Response.json({ code: caller.error }, { status: caller.status });
  const id = z.uuid().safeParse((await params).id);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!id.success || !parsed.success)
    return Response.json({ code: "invalid" }, { status: 400 });
  const result = await database!.submitVolunteerResult(
    caller.userId,
    id.data,
    "upload" in parsed.data ? parsed.data.upload : null,
    singleBrowserScan(),
  );
  const status =
    result.status === "not_found"
      ? 404
      : result.status === "expired"
        ? 410
        : result.status === "mismatch"
          ? 400
          : result.status === "duplicate"
            ? 409
            : 200;
  return Response.json(result, { status });
}
