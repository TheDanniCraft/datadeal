import { sampleRewardedUnit } from "./adsense";

/**
 * Collects the reward for a finished ad: "unlocked", or the id of a reward the
 * visitor still has to choose or fly. Google's sample ad is settled by the
 * browser (local development only). A live ad is settled by Google's callback
 * to the server, which can arrive a few seconds later.
 */
export async function settleReward(
  adUnit: string,
  offer: { id: string; host?: string; scanId?: string },
): Promise<"unlocked" | { id: string }> {
  const sample = adUnit === sampleRewardedUnit;
  for (let attempt = 0; attempt < (sample ? 1 : 15); attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 1500));
    const response = await fetch(
      sample ? "/api/v1/rewards/local-sample" : "/api/v1/rewards/offers",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          sample
            ? { host: offer.host, scanId: offer.scanId, completionId: offer.id }
            : { action: "claim", id: offer.id },
        ),
      },
    );
    if (!response.ok) throw new Error("Reward could not be saved");
    if (response.status === 204) return "unlocked";
    const reward: { id: string; state: string } = await response.json();
    if (reward.state !== "pending") return { id: reward.id };
  }
  throw new Error("Reward is not confirmed yet");
}
