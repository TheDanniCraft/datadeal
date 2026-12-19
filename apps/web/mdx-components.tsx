import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { textLink } from "./lib/link-style";

/** How Markdown in articles renders: links in the site's own style. */
const components: MDXComponents = {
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
