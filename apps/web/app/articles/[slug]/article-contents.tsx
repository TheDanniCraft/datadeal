"use client";

import { useEffect, useState } from "react";

/** Jump links beside an article, read from its headings; marks the section in view. */
export function ArticleContents({ articleId }: { articleId: string }) {
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]);
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    const headings = [
      ...document.querySelectorAll<HTMLElement>(`#${articleId} h2[id]`),
    ];
    setSections(
      headings.map(({ id, textContent }) => ({ id, title: textContent ?? "" })),
    );
    // The current section is the last heading above the upper third.
    const update = () =>
      setCurrent(
        headings
          .filter(
            (heading) =>
              heading.getBoundingClientRect().top < window.innerHeight / 3,
          )
          .at(-1)?.id,
      );
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [articleId]);

  return (
    <nav
      aria-label="Sections of this article"
      className="hidden max-h-[calc(100vh-10rem)] overflow-y-auto lg:block"
    >
      <p className="mb-3 text-sm font-semibold">In this article</p>
      <ul className="border-s border-border text-sm">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={"#" + id}
              aria-current={current === id ? "location" : undefined}
              className="-ms-px block border-s border-transparent py-1.5 ps-4 text-muted transition-colors hover:text-foreground aria-[current]:border-accent aria-[current]:font-medium aria-[current]:text-foreground"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
