import { pointsEnabled } from "../../lib/points-flag";
import { AccountTabs, type AccountSection } from "./account-tabs";

const sections: AccountSection[] = [
  { label: "Overview", href: "/account", icon: "account" },
  { label: "Billing and Pro", href: "/account/billing", icon: "billing" },
  { label: "Developer API", href: "/account/developer", icon: "developer" },
  { label: "Library", href: "/account/library", icon: "watchlist" },
  { label: "Work mode", href: "/account/work", icon: "work" },
];

/** The account sections: a scrolling tab row on phones, a list beside the page on wider screens. */
export function AccountNavigation({ current }: { current: string }) {
  const available = pointsEnabled()
    ? [
        ...sections,
        { label: "Points", href: "/account/rewards", icon: "points" } as const,
      ]
    : sections;
  return <AccountTabs sections={available} current={current} />;
}
