"use client";

import { Button, Drawer, Popover } from "@heroui/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DomainSearch } from "./search";

/** Pages in the menu, with the drawing and the line the mobile menu shows. */
const destinations = [
  {
    href: "/reports",
    label: "Reports",
    about: "How each website rates",
    icon: "M6 3h9l4 4v14H6zM14 3v5h5M9.5 13h6M9.5 17h4",
  },
  {
    href: "/insights",
    label: "Insights",
    about: "The numbers across all reports",
    icon: "M4 20h16M7 16v-5M12 16V5M17 16V9",
  },
  {
    href: "/articles",
    label: "Articles",
    about: "Guides you can play with",
    icon: "M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20",
  },
  {
    href: "/methodology",
    label: "Methodology",
    about: "How we work out a rating",
    icon: "M12 4v16M8 20h8M5 7h14M5 7l-2.5 6.5h5zM19 7l-2.5 6.5h5z",
  },
  {
    href: "/pricing",
    label: "Pricing",
    about: "What’s free, and what Pro adds",
    icon: "M4 4h8l8.5 8.5-8 8L4 12zM8.5 8.5h.01",
  },
  {
    href: "/account/developer",
    label: "Developers",
    about: "API keys and documentation",
    icon: "m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14",
  },
  {
    href: "/account",
    label: "Account",
    about: "Sign in and settings",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.5-4 3.5-6 7.5-6s7 2 7.5 6",
  },
] as const;

/** The menu entry the visitor is on; the longest address wins, so that /account/developer is not also Account. */
function currentDestination(pathname: string) {
  return destinations
    .filter(({ href }) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function SiteNavigation() {
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const current = currentDestination(usePathname());
  return (
    <div className="flex items-center gap-1 sm:gap-3">
      <nav
        className="hidden items-center gap-6 lg:flex"
        aria-label="Main navigation"
      >
        {destinations.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={href === current ? "page" : undefined}
            className="py-2 hover:underline aria-[current=page]:font-medium aria-[current=page]:text-accent"
          >
            {label}
          </Link>
        ))}
      </nav>
      <Popover isOpen={search} onOpenChange={setSearch}>
        <Button isIconOnly variant="ghost" aria-label="Search websites">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current"
            strokeWidth="2"
          >
            <circle cx="10" cy="10" r="6.5" />
            <path d="m15 15 6 6" />
          </svg>
        </Button>
        <Popover.Content
          placement="bottom end"
          className="w-[min(28rem,calc(100vw-2rem))]"
        >
          <Popover.Dialog aria-label="Search websites" className="p-4">
            <DomainSearch autoFocus onNavigate={() => setSearch(false)} />
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
      <Drawer isOpen={menu} onOpenChange={setMenu}>
        <Button
          isIconOnly
          variant="ghost"
          className="lg:hidden"
          aria-label="Menu"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 8h16M4 16h16" />
          </svg>
        </Button>
        <Drawer.Backdrop variant="blur">
          <Drawer.Content placement="right">
            <Drawer.Dialog className="w-[min(22rem,calc(100vw-2.5rem))]">
              <Drawer.CloseTrigger />
              <Drawer.Header>
                <Drawer.Heading>Menu</Drawer.Heading>
              </Drawer.Header>
              <Drawer.Body>
                <nav aria-label="Mobile navigation">
                  <ul className="grid list-none gap-1 p-0">
                    {destinations.map(({ href, label, about, icon }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={() => setMenu(false)}
                          aria-current={href === current ? "page" : undefined}
                          className="group -mx-2 flex items-center gap-4 rounded-2xl p-2 outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-focus aria-[current=page]:bg-surface-secondary"
                        >
                          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-secondary text-muted transition-colors group-hover:text-accent group-aria-[current=page]:bg-accent group-aria-[current=page]:text-accent-foreground">
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="size-5 fill-none stroke-current"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d={icon} />
                            </svg>
                          </span>
                          <span className="grid">
                            <span className="font-semibold text-foreground">
                              {label}
                            </span>
                            <span className="text-sm text-muted">{about}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </div>
  );
}
