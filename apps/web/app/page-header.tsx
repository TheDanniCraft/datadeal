import type { ReactNode } from "react";

/** Heading of a section on a public page. */
export const sectionHeading = "text-2xl font-semibold tracking-tight";

/** Title and intro shared by the public pages, aligned with the logo. */
export function PageHeader({
  title,
  badge,
  centered = false,
  children,
}: {
  title: ReactNode;
  /** Shown next to the title, such as a "Preview" chip. */
  badge?: ReactNode;
  centered?: boolean;
  /** The intro; a string becomes a muted paragraph. */
  children?: ReactNode;
}) {
  return (
    <header
      className={
        "grid gap-4" + (centered ? " justify-items-center text-center" : "")
      }
    >
      <h1 className="flex flex-wrap items-center gap-3 text-4xl leading-tight font-semibold tracking-tight md:text-6xl">
        {title}
        {badge}
      </h1>
      {typeof children === "string" ? (
        <p className="max-w-prose text-lg leading-relaxed text-muted">
          {children}
        </p>
      ) : (
        children
      )}
    </header>
  );
}

/** The intro paragraph under a page title, when it needs more than a string. */
export function PageIntro({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-prose text-lg leading-relaxed text-muted">{children}</p>
  );
}

/** Jump links beside a long page; hidden on phones. */
export function OnThisPage({
  label,
  sections,
}: {
  label: string;
  sections: readonly (readonly [id: string, title: string])[];
}) {
  return (
    <nav
      aria-label={label}
      className="hidden self-start md:sticky md:top-6 md:block"
    >
      <p className="mb-3 text-sm font-semibold">On this page</p>
      <ul className="space-y-1 text-sm">
        {sections.map(([id, title]) => (
          <li key={id}>
            <a
              href={"#" + id}
              className="inline-block py-2 text-muted hover:text-foreground hover:underline"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
