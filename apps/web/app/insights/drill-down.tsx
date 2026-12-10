"use client";

import { getDomain } from "tldts";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Avatar,
  Breadcrumbs,
  Button,
  Card,
  Chip,
  Meter,
  SearchField,
  Table,
  Tabs,
  Tag,
  TagGroup,
  type SortDescriptor,
} from "@heroui/react";
import { insightsHref, maxGroups, tagLabel } from "../../lib/insight-tags";
import { groupColor, groupDot } from "./group-tone";

type Row = {
  tag: string;
  sites: number;
  median: number | null;
  /** Sites with a rating; only these can show tracking before the choice. */
  rated: number;
  tracks: number;
};
type Site = {
  domain: string;
  score: number | null;
  grade: string;
  category: string | null;
  country: string | null;
};

/** What a group can be broken down by, in drill-down order. */
const dimensions = [
  ["category", "Site type"],
  ["purpose", "Purpose"],
  ["company", "Company"],
  ["provider", "Service"],
  ["country", "Country"],
  ["hosting", "Hosted in"],
] as const;
type Dimension = (typeof dimensions)[number][0] | "sites";

/** Rows shown before "Show all". */
const shown = 15;

const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;

// Icons live on the registrable domain: securepubads.g.doubleclick.net has none.
const favicon = (host: string) =>
  "/api/v1/domains/" + encodeURIComponent(getDomain(host) ?? host) + "/favicon";

function Icon({ host }: { host: string }) {
  return (
    <Avatar
      size="sm"
      aria-hidden="true"
      color="accent"
      variant="soft"
      className="size-6 shrink-0 rounded-md"
    >
      <Avatar.Image
        className="size-full rounded-md bg-white object-contain p-0.5"
        alt=""
        src={favicon(host)}
      />
      <Avatar.Fallback className="rounded-md text-[10px] font-semibold uppercase">
        {host[0]}
      </Avatar.Fallback>
    </Avatar>
  );
}

/**
 * A drill-down in the manner of an SAP Fiori analytical list: the path so
 * far as breadcrumbs, a table that breaks the current sites down by one
 * dimension, and a row press that drills into it. Software and tech →
 * Advertising → Google ends on the software sites that use Google for
 * advertising; the Sites tab lists them at any step.
 */
export function DrillDown({
  groups,
  overall,
  total,
}: {
  groups: {
    name: string;
    tags: string[];
    sites: number;
    rows: Row[];
    list: Site[];
  }[];
  /** Sites with each tag among all scanned sites, for the "vs all" column. */
  overall: Record<string, number>;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [active, setSelected] = useState(0);
  const selected = Math.min(active, groups.length - 1);
  const group = groups[selected];
  const [find, setFind] = useState("");
  // Long paths fold their middle steps into "…" until pressed.
  const [expanded, setExpanded] = useState(false);
  const steps = [
    { id: "0", label: "All sites" },
    ...group.tags.map((tag, index) => ({
      id: String(index + 1),
      label: tagLabel(tag),
    })),
  ];
  const crumbs =
    steps.length > 3 && !expanded
      ? [steps[0], { id: "more", label: "…" }, ...steps.slice(-1)]
      : steps;
  const used = new Set(group.tags.map((tag) => tag.split(":")[0]));
  // The next dimension not yet in the path, as Fiori steps down a hierarchy.
  const next: Dimension =
    dimensions.find(([kind]) => !used.has(kind))?.[0] ?? "sites";
  const [chosen, setDimension] = useState<{ key: string; by: Dimension }>();
  const pathKey = group.tags.join(",") + "|" + selected;
  const by = chosen?.key === pathKey ? chosen.by : next;
  const [all, setAll] = useState(false);
  const [sort, setSort] = useState<SortDescriptor>({
    column: "sites",
    direction: "descending",
  });

  const navigate = (next: string[][]) =>
    startTransition(() =>
      router.push(insightsHref(...next), { scroll: false }),
    );
  const go = (tags: string[]) => {
    setFind("");
    navigate(
      groups.map((other, index) => (index === selected ? tags : other.tags)),
    );
  };

  const rows = useMemo(() => {
    if (by === "sites") return [];
    const needle = find.trim().toLowerCase();
    const filtered = group.rows.filter(
      (row) =>
        row.tag.startsWith(by + ":") &&
        (!needle ||
          row.tag.toLowerCase().includes(needle) ||
          tagLabel(row.tag).toLowerCase().includes(needle)),
    );
    const value = (row: Row) =>
      sort.column === "median"
        ? (row.median ?? -1)
        : sort.column === "tracks"
          ? row.rated
            ? row.tracks / row.rated
            : -1
          : sort.column === "lift"
            ? row.sites / group.sites - (overall[row.tag] ?? 0) / total
            : row.sites;
    return [...filtered].sort(
      (a, b) =>
        (sort.direction === "ascending" ? 1 : -1) * (value(a) - value(b)) ||
        a.tag.localeCompare(b.tag),
    );
  }, [by, group, sort, overall, total, find]);
  const sites = useMemo(() => {
    const needle = find.trim().toLowerCase();
    const list = needle
      ? group.list.filter((site) => site.domain.includes(needle))
      : group.list;
    const value = (site: Site) =>
      sort.column === "median" ? (site.score ?? -1) : 0;
    return sort.column === "median"
      ? [...list].sort(
          (a, b) =>
            (sort.direction === "ascending" ? 1 : -1) * (value(a) - value(b)),
        )
      : list;
  }, [group, sort, find]);
  const visible = all ? rows : rows.slice(0, shown);
  const filteredPath = group.tags.length > 0;

  const sortable = (id: string, label: string, extra = "") => (
    <Table.Column id={id} allowsSorting className={"text-end " + extra}>
      {({ sortDirection }) => (
        <Table.SortableColumnHeader sortDirection={sortDirection}>
          {label}
        </Table.SortableColumnHeader>
      )}
    </Table.Column>
  );

  return (
    <Card
      className={`min-w-0 gap-4 p-4 transition-opacity md:p-5 ${pending ? "opacity-60" : ""}`}
      aria-busy={pending}
    >
      {/* The groups: one is drilled into, the others are compared with it. */}
      <div className="flex flex-wrap items-center gap-2">
        {groups.length > 1 && (
          <TagGroup
            aria-label="Groups"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[String(selected)]}
            onSelectionChange={(keys) => {
              const [key] = [...keys];
              if (key !== undefined) {
                setSelected(Number(key));
                setFind("");
                setAll(false);
              }
            }}
            onRemove={(keys) => {
              const gone = new Set([...keys].map(Number));
              setSelected(0);
              navigate(
                groups
                  .filter((_, index) => !gone.has(index))
                  .map((item) => item.tags),
              );
            }}
          >
            <TagGroup.List>
              {groups.map((item, index) => (
                <Tag key={index} id={String(index)} textValue={item.name}>
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full ${groupDot(index)}`}
                  />
                  <span className="max-w-48 truncate">{item.name}</span>
                  <span className="text-muted tabular-nums">{item.sites}</span>
                </Tag>
              ))}
            </TagGroup.List>
          </TagGroup>
        )}
        {groups.length < maxGroups && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setSelected(groups.length);
              setFind("");
              navigate([...groups.map((item) => item.tags), []]);
            }}
          >
            {groups.length > 1
              ? "+ Add a group"
              : "+ Compare with another group"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs
          aria-label="Drill-down path"
          className="min-w-0 flex-wrap"
          onAction={(key) =>
            key === "more"
              ? setExpanded(true)
              : go(group.tags.slice(0, Number(key)))
          }
        >
          {crumbs.map(({ id, label }) => (
            <Breadcrumbs.Item
              key={id}
              id={id}
              className="max-w-48 min-w-0 truncate"
              aria-label={id === "more" ? "Show the whole path" : undefined}
            >
              {label}
            </Breadcrumbs.Item>
          ))}
        </Breadcrumbs>
      </div>

      <Tabs
        selectedKey={by}
        onSelectionChange={(key) => {
          setDimension({ key: pathKey, by: key as Dimension });
          setAll(false);
        }}
        variant="secondary"
      >
        <Tabs.ListContainer className="overflow-x-auto">
          <Tabs.List aria-label="Break down by">
            {dimensions
              .filter(([kind]) =>
                group.rows.some((row) => row.tag.startsWith(kind + ":")),
              )
              .map(([kind, label]) => (
                <Tabs.Tab key={kind} id={kind} className="whitespace-nowrap">
                  {label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            <Tabs.Tab id="sites" className="whitespace-nowrap">
              Sites ({group.sites})
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>

      <SearchField
        aria-label="Find in this table"
        value={find}
        onChange={setFind}
        className="max-w-xs"
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            placeholder={by === "sites" ? "Find a site" : "Find, e.g. Google"}
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      {by === "sites" ? (
        <Table key="sites" className="min-w-0">
          <Table.ScrollContainer>
            <Table.Content
              aria-label={`Sites in ${group.name}`}
              className="w-full sm:min-w-[34rem]"
              sortDescriptor={sort}
              onSortChange={setSort}
              onRowAction={(key) =>
                router.push("/report/" + encodeURIComponent(String(key)))
              }
            >
              <Table.Header>
                <Table.Column id="site" isRowHeader>
                  Site
                </Table.Column>
                <Table.Column id="type">Type</Table.Column>
                <Table.Column id="country">Country</Table.Column>
                {sortable("median", "Score")}
              </Table.Header>
              <Table.Body>
                {sites.map((site) => (
                  <Table.Row
                    key={site.domain}
                    id={site.domain}
                    className="cursor-pointer"
                  >
                    <Table.Cell>
                      <span className="flex items-center gap-2">
                        <Icon host={site.domain} />
                        <span className="truncate">{site.domain}</span>
                      </span>
                    </Table.Cell>
                    <Table.Cell className="text-muted">
                      {site.category
                        ? tagLabel("category:" + site.category)
                        : "–"}
                    </Table.Cell>
                    <Table.Cell className="text-muted">
                      {site.country ? tagLabel("country:" + site.country) : "–"}
                    </Table.Cell>
                    <Table.Cell className="text-end">
                      <Chip
                        size="sm"
                        data-rating={site.grade.toLowerCase()}
                        className="bg-[color-mix(in_oklab,var(--rating,var(--muted))_14%,var(--surface))] text-[var(--rating,var(--muted))]"
                      >
                        <Chip.Label className="font-semibold tabular-nums">
                          {site.score ?? "–"}
                        </Chip.Label>
                      </Chip>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      ) : (
        // A table per dimension and path: its columns differ.
        <Table key={by + pathKey} className="min-w-0">
          <Table.ScrollContainer>
            <Table.Content
              aria-label={`${group.name} by ${dimensions.find(([kind]) => kind === by)?.[1]}`}
              className="w-full sm:min-w-[36rem]"
              sortDescriptor={sort}
              onSortChange={setSort}
              onRowAction={(key) => go([...group.tags, String(key)])}
            >
              <Table.Header>
                <Table.Column id="name" isRowHeader>
                  {dimensions.find(([kind]) => kind === by)?.[1]}
                </Table.Column>
                {sortable("sites", "Sites")}
                {filteredPath &&
                  sortable("lift", "vs all sites", "max-sm:hidden")}
                {sortable("median", "Score")}
                {sortable("tracks", "Track first", "max-sm:hidden")}
              </Table.Header>
              <Table.Body>
                {visible.map((row) => {
                  const share = percent(row.sites, group.sites);
                  const base = percent(overall[row.tag] ?? 0, total);
                  const gap = share - base;
                  const host = row.tag.startsWith("provider:")
                    ? row.tag.slice(9)
                    : null;
                  return (
                    <Table.Row
                      key={row.tag}
                      id={row.tag}
                      className="cursor-pointer"
                    >
                      {/* Names wrap on phones, so Score keeps its room. */}
                      <Table.Cell className="max-sm:whitespace-normal">
                        <span className="flex items-center gap-2">
                          {host && <Icon host={host} />}
                          <span className="sm:truncate">
                            {tagLabel(row.tag, { short: true })}
                          </span>
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="flex items-center justify-end gap-2">
                          <Meter
                            aria-hidden="true"
                            size="sm"
                            color={groupColor(selected)}
                            value={share}
                            className="w-20 max-sm:hidden"
                          >
                            <Meter.Track>
                              <Meter.Fill />
                            </Meter.Track>
                          </Meter>
                          <span className="text-end tabular-nums sm:w-16">
                            {row.sites}
                            <span className="text-xs text-muted max-sm:hidden">
                              {" "}
                              · {share}%
                            </span>
                          </span>
                        </span>
                      </Table.Cell>
                      {filteredPath && (
                        <Table.Cell
                          className={`text-end text-sm tabular-nums max-sm:hidden ${gap >= 10 ? "text-warning" : gap <= -10 ? "text-success" : "text-muted"}`}
                        >
                          {gap > 0 ? "+" : gap < 0 ? "−" : "±"}
                          {Math.abs(gap)} pts
                        </Table.Cell>
                      )}
                      <Table.Cell className="text-end font-semibold tabular-nums">
                        {row.median ?? "–"}
                      </Table.Cell>
                      <Table.Cell className="text-end text-muted tabular-nums max-sm:hidden">
                        {row.rated ? percent(row.tracks, row.rated) + "%" : "–"}
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {by === "sites" ? (
            "Press a site to open its report."
          ) : (
            <>
              Press a row to drill into it. Score is the median out of 100.
              {/* Only the columns shown on phones. */}
              <span className="max-sm:hidden">
                {filteredPath &&
                  " “vs all sites” compares the share here with all scanned sites."}{" "}
                “Track first” is the share of rated sites that track before you
                choose.
              </span>
            </>
          )}
        </p>
        {by !== "sites" && rows.length > shown && (
          <Button size="sm" variant="secondary" onPress={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </Button>
        )}
      </div>
    </Card>
  );
}
