import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { kbdVariants } from "@heroui/styles";
import { textLink } from "./lib/link-style";

/** "What you can do" → "what-you-can-do", for links to a section. */
const headingId = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * How Markdown in articles renders: links in the site's own style, headings
 * that can be linked to.
 */
const components: MDXComponents = {
  h2: ({ children }) => (
    <h2
      id={typeof children === "string" ? headingId(children) : undefined}
      className="mt-14 scroll-mt-6 text-2xl font-semibold tracking-tight text-balance md:text-3xl"
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3
      id={typeof children === "string" ? headingId(children) : undefined}
      className="mt-12 scroll-mt-6 text-xl font-semibold tracking-tight text-balance"
    >
      {children}
    </h3>
  ),
  // Long lines scroll inside the block instead of widening the page.
  pre: ({ children }) => (
    <pre
      tabIndex={0}
      className="mt-5 overflow-x-auto rounded-2xl border border-border bg-surface p-4 text-sm leading-relaxed whitespace-pre sm:p-5"
    >
      {children}
    </pre>
  ),
  Kbd: ({ children }) => <kbd className={kbdVariants().base()}>{children}</kbd>,
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link className={textLink} href={href}>
        {children}
      </Link>
    ) : (
      <a
        className={textLink}
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {children}
      </a>
    ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
