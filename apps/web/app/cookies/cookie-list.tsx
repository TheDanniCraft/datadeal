"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Label,
  SearchField,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import {
  cookiePath,
  findCookie,
  purposeLabels,
  type CookiePurpose,
} from "../../lib/cookies";
import { guessCookie } from "../../lib/cookies/guess";
import { textLink } from "../../lib/link-style";
import { PurposeChip } from "./purpose-chip";

type Row = {
  slug: string;
  name: string;
  owner: string;
  purpose: CookiePurpose;
  summary: string;
  sites: number;
};

/** The cookies with a search that also understands full names like _ga_AB12. */
export function CookieList({
  rows,
  counted,
}: {
  rows: readonly Row[];
  /** Whether the numbers of sites are known. */
  counted: boolean;
}) {
  const [text, setText] = useState("");
  const [purpose, setPurpose] = useState<CookiePurpose | "all">("all");
  // People paste "name=value"; the value isn't needed.
  const find = text.trim().split(/[=\s]/)[0]!.toLowerCase();
  const exact = find
    ? findCookie(text.trim().split(/[=\s]/)[0]!)?.slug
    : undefined;
  const shown = rows.filter(
    (row) =>
      (purpose === "all" || row.purpose === purpose) &&
      (!find ||
        row.slug === exact ||
        row.name.toLowerCase().includes(find) ||
        row.owner.toLowerCase().includes(find)),
  );
  return (
    <div className="grid gap-6">
      <div className="grid gap-4">
        <SearchField value={text} onChange={setText} className="max-w-xl">
          <Label>Cookie or company</Label>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input
              placeholder="_ga"
              maxLength={200}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <ToggleButtonGroup
          aria-label="Purpose"
          selectionMode="single"
          disallowEmptySelection
          isDetached
          size="sm"
          className="flex-wrap justify-start"
          selectedKeys={[purpose]}
          onSelectionChange={(keys) =>
            setPurpose([...keys][0] as CookiePurpose | "all")
          }
        >
          <ToggleButton id="all">All</ToggleButton>
          {(Object.keys(purposeLabels) as CookiePurpose[]).map((key) => (
            <ToggleButton key={key} id={key}>
              {purposeLabels[key]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
      <p aria-live="polite" className="text-sm text-muted">
        {shown.length === 1 ? "1 cookie" : `${shown.length} cookies`}
      </p>
      {shown.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((row) => (
            <li key={row.slug}>
              <Link
                href={cookiePath(row.slug)}
                className="grid h-full content-start gap-2 rounded-2xl bg-surface p-5 no-underline transition-colors hover:bg-surface-secondary"
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold wrap-anywhere">
                    {row.name}
                  </span>
                  <PurposeChip purpose={row.purpose} />
                </span>
                <span className="text-sm text-muted">
                  {row.owner}
                  {counted &&
                    row.sites > 0 &&
                    ` · on ${row.sites} ${row.sites === 1 ? "site" : "sites"}`}
                </span>
                <span className="text-sm leading-relaxed">{row.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Unknown name={text.trim().split(/[=\s]/)[0]!} />
      )}
    </div>
  );
}

/** What the name still gives away when the database doesn't have it. */
function Unknown({ name }: { name: string }) {
  const { similar, hints } = guessCookie(name);
  return (
    <div className="grid max-w-prose gap-3">
      {similar ? (
        <p>
          Did you mean{" "}
          <Link className={textLink} href={cookiePath(similar.slug)}>
            {similar.name}
          </Link>
          ? {similar.summary}
        </p>
      ) : (
        hints.length > 0 && (
          <>
            <p>We don’t know this one, but its name gives something away:</p>
            <ul className="grid list-disc gap-1 ps-5">
              {hints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ul>
          </>
        )
      )}
      <p className="text-muted">
        {similar || hints.length
          ? "That is a guess from the name. The domain next to it tells you more."
          : "We can’t explain this one yet. Look at which domain the cookie belongs to: that often says more than its name."}
      </p>
    </div>
  );
}
