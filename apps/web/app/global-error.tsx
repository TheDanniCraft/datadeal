"use client";

import { ColorScheme } from "./color-scheme";
import { ErrorMessage } from "./error-message";
import "./globals.css";

/** The layout itself failed, so this brings its own page. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" data-theme="mouve-light">
      <body className="m-0 bg-background px-5 font-sans text-base leading-[1.55] text-foreground">
        <title>Something broke · DataDeal</title>
        <ColorScheme />
        <main>
          <ErrorMessage {...props} />
        </main>
      </body>
    </html>
  );
}
