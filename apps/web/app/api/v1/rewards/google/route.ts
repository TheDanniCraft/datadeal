import { z } from "zod";
import { siteConfig } from "@datadeal/config";
import { verifiedRewardCallback } from "../../../../../lib/ads/reward-callback";
import {
  createRewardHolder,
  liveRewardsConfigured,
  liveRewardsEnabled,
  rewardHolder,
} from "../../../../../lib/local-reward";
import { database } from "../../../../../lib/reports";

const callback = z.object({
  ad_unit: z.string().min(1),
  transaction_id: z.string().min(1).max(256),
  custom_data: z.uuid(),
});
const answer = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Google calls this after a visitor finished a rewarded ad. It is the only way
 * a live ad earns anything: the browser merely collects what is settled here.
 */
export async function GET(request: Request) {
  if (!liveRewardsConfigured()) return answer(404);
  const result = await verifiedRewardCallback(request.url);
  const params = "params" in result ? result.params : null;
  if (!liveRewardsEnabled()) {
    // Set-up phase: show what Google really sends, without granting anything.
    console.info(
      JSON.stringify({
        event: "reward_callback_check",
        verified: Boolean(params),
        rejected: "rejected" in result ? result.rejected : null,
        parameters: [...new Set(new URL(request.url).searchParams.keys())]
          .slice(0, 20)
          .map((name) => name.slice(0, 40)),
        adUnit: params?.get("ad_unit")?.slice(0, 200) ?? null,
      }),
    );
    return answer(params ? 200 : 403);
  }
  if (!params) return answer(403);
  const input = callback.safeParse(Object.fromEntries(params));
  // Google signs callbacks for every publisher, so the ad unit must be ours.
  if (
    !input.success ||
    input.data.ad_unit !== siteConfig().points.rewardedAds.callbackAdUnit
  )
    return answer(403);
  if (!database) return answer(503);
  const { custom_data: id, transaction_id: receiptId } = input.data;
  const settled = await database.settleVerifiedOffer(
    id,
    receiptId,
    (scanId) => rewardHolder(scanId, createRewardHolder(id))!.holderHash,
  );
  if (settled !== "settled")
    console.warn(
      JSON.stringify({ event: "reward_callback_unsettled", reason: settled }),
    );
  // Final either way: repeating the callback can't change the outcome.
  return answer(200);
}
