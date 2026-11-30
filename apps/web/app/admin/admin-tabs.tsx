"use client";

import Link from "next/link";
import { Tabs } from "@heroui/react";

/** The admin area's pages as HeroUI tabs that link to each page. */
export function AdminTabs({
  tabs,
  current,
}: {
  tabs: { label: string; href: string }[];
  current: string;
}) {
  return (
    <Tabs
      selectedKey={current}
      variant="secondary"
      className="w-fit max-w-full"
    >
      <Tabs.ListContainer>
        <Tabs.List aria-label="Admin sections">
          {tabs.map(({ label, href }) => (
            <Tabs.Tab
              key={href}
              id={href}
              href={href}
              className="w-auto"
              render={(props) => (
                <Link {...(props as React.ComponentProps<typeof Link>)} />
              )}
            >
              {label}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}
