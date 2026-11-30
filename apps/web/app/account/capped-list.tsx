"use client";

import { Children, useState, type ReactNode } from "react";
import { Button } from "@heroui/react";

/** The first rows of a long list, with a button for the rest. */
export function CappedList({
  children,
  limit = 10,
  noun = "entries",
}: {
  children: ReactNode;
  limit?: number;
  noun?: string;
}) {
  const [all, setAll] = useState(false);
  const rows = Children.toArray(children);
  const hidden = rows.length - limit;
  return (
    <>
      {all || hidden <= 0 ? rows : rows.slice(0, limit)}
      {hidden > 0 && (
        <div className="px-4 py-3">
          <Button size="sm" variant="tertiary" onPress={() => setAll(!all)}>
            {all ? "Show fewer" : `Show ${hidden} older ${noun}`}
          </Button>
        </div>
      )}
    </>
  );
}
