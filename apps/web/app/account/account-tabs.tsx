"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Tabs } from "@heroui/react";
import { AccountIcon, type AccountSymbol } from "./account-icon";
import { useStaff } from "./staff-navigation";

export type AccountSection = {
  label: string;
  href: string;
  icon: AccountSymbol;
};

function SectionTabs({
  sections,
  current,
  orientation,
}: {
  sections: AccountSection[];
  current: string;
  orientation: "horizontal" | "vertical";
}) {
  return (
    <Tabs
      selectedKey={current}
      orientation={orientation}
      variant="secondary"
      align="start"
    >
      <Tabs.ListContainer>
        <Tabs.List aria-label="Account sections">
          {sections.map(({ label, href, icon }) => (
            <Tabs.Tab
              key={href}
              id={href}
              href={href}
              render={(props) => (
                <Link {...(props as React.ComponentProps<typeof Link>)} />
              )}
              className="gap-2 whitespace-nowrap [&_svg]:size-4"
            >
              <AccountIcon name={icon} />
              {label}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}

/**
 * HeroUI tabs as links: a scrolling row on phones, a vertical list on wider
 * screens. Admin is added for moderators and admins.
 */
export function AccountTabs({
  sections,
  current,
}: {
  sections: AccountSection[];
  current: string;
}) {
  const staff = useStaff();
  const all = staff
    ? [...sections, { label: "Admin", href: "/admin", icon: "shield" } as const]
    : sections;
  const selected =
    current === "/admin" || current.startsWith("/admin/") ? "/admin" : current;
  const row = useRef<HTMLElement>(null);
  // Scroll the phone tab row so the selected tab is in view.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    let scroller = tab?.parentElement;
    while (scroller && scroller.scrollWidth <= scroller.clientWidth)
      scroller =
        scroller.parentElement === row.current ? null : scroller.parentElement;
    if (!tab || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const place = tab.getBoundingClientRect();
    scroller.scrollLeft +=
      place.left - box.left - (box.width - place.width) / 2;
  }, [selected]);
  return (
    <>
      <nav ref={row} aria-label="Account" className="min-w-0 md:hidden">
        <SectionTabs
          sections={all}
          current={selected}
          orientation="horizontal"
        />
      </nav>
      <nav aria-label="Account" className="hidden md:block">
        <SectionTabs sections={all} current={selected} orientation="vertical" />
      </nav>
    </>
  );
}
