import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { buttonVariants } from "@heroui/styles";
import { link } from "../lib/link-style";
import { ColorScheme } from "./color-scheme";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      {/* The 404 can render in the browser without the layout's effects. */}
      <ColorScheme />
      <EmptyState size="lg" className="py-16 md:py-24">
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 fill-none stroke-current"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="10" cy="10" r="6.5" />
              <path d="m15 15 6 6" />
            </svg>
          </EmptyState.Media>
          <EmptyState.Title>Page not found</EmptyState.Title>
          <EmptyState.Description>
            This page doesn&apos;t exist or has moved.
          </EmptyState.Description>
        </EmptyState.Header>
        <EmptyState.Content className="items-center gap-4">
          <Link className={buttonVariants({ variant: "primary" })} href="/">
            Check a website
          </Link>
          <Link className={link} href="/reports">
            See all reports
          </Link>
        </EmptyState.Content>
      </EmptyState>
    </>
  );
}
