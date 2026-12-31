import { Chip } from "@heroui/react/chip";
import { purposeLabels, type CookiePurpose } from "../../lib/cookies";

const colors = {
  advertising: "danger",
  analytics: "warning",
  consent: "default",
  security: "success",
  needed: "success",
} as const satisfies Record<CookiePurpose, string>;

/** What a cookie is for, in one word. */
export function PurposeChip({ purpose }: { purpose: CookiePurpose }) {
  return (
    <Chip
      size="sm"
      variant={purpose === "consent" ? "secondary" : "soft"}
      color={colors[purpose]}
      className="tracking-normal"
    >
      {purposeLabels[purpose]}
    </Chip>
  );
}
