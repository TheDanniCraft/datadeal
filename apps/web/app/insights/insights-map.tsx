"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Card, Meter, Tabs } from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import { Map } from "@heroui-pro/react/map";
import type { StyleSpecification } from "maplibre-gl";
import { insightsHref } from "../../lib/insight-tags";
import { groupColor, groupDot, groupTone } from "./group-tone";

type CountryCount = { country: string; based: number; hosted: number };
type Outline = GeoJSON.FeatureCollection<
  GeoJSON.Geometry,
  { iso2: string | null; name: string; center: [number, number] | null }
>;

const views = {
  based: {
    label: "Based in",
    tag: "country",
    note: "Where the company behind each site is based, from its imprint or privacy policy, or else its country domain.",
  },
  hosted: {
    label: "Hosted in",
    tag: "hosting",
    note: "Where each site's servers are, by their network.",
  },
} as const;
type View = keyof typeof views;

/** Countries listed beside the map. */
const listed = 8;

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** A CSS colour as rgb(), which MapLibre understands (oklch it doesn't). */
function resolve(color: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  const probe = document.createElement("span");
  probe.style.color = color;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement("canvas").getContext("2d");
  if (!value || !canvas) return fallback;
  canvas.fillStyle = fallback;
  canvas.fillStyle = value;
  return canvas.fillStyle;
}

/**
 * `color` laid over `background` at `amount` (0–1), as one solid colour.
 * MapLibre fills ignore the alpha in rgba(), so blend before handing over.
 */
function blend(color: string, background: string, amount: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return color;
  context.fillStyle = background;
  context.fillRect(0, 0, 1, 1);
  context.globalAlpha = amount;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Where the sites of a group are, as Google Trends shows interest by
 * region: a world map shaded by sites, and the leading countries beside
 * it. No map tiles: the outlines are our own file, so nothing loads from
 * third parties.
 */
export function RegionSection({
  groups,
}: {
  groups: { name: string; tags: string[]; counts: CountryCount[] }[];
}) {
  const [view, setView] = useState<View>("based");
  const [selected, setSelected] = useState(0);
  const group = groups[selected] ?? groups[0];
  const [outline, setOutline] = useState<Outline>();
  const [colors, setColors] = useState<{
    land: string;
    surface: string;
    tones: string[];
  }>();
  useEffect(() => {
    fetch("/maps/countries.json")
      .then((response) => response.json())
      .then(setOutline)
      .catch(() => undefined);
    const surface = resolve("var(--surface)", "#ffffff");
    setColors({
      // Muted text colour, faded into the card: visible in both themes.
      land: blend(resolve("var(--muted)", "#71717a"), surface, 0.22),
      surface,
      tones: groups.map((_, index) => resolve(groupTone(index), "#6366f1")),
    });
  }, [groups]);

  const values = group.counts
    .map((row) => ({ country: row.country, sites: row[view] }))
    .filter((row) => row.sites > 0)
    .sort((a, b) => b.sites - a.sites || a.country.localeCompare(b.country));
  const total = values.reduce((sum, row) => sum + row.sites, 0);
  const max = Math.max(1, ...values.map((row) => row.sites));
  const tone = colors?.tones[selected] ?? colors?.tones[0];

  const mapStyle = useMemo<StyleSpecification | undefined>(() => {
    if (!outline || !colors || !tone) return undefined;
    const fill: unknown[] = ["match", ["get", "iso2"]];
    for (const { country, sites } of values)
      fill.push(
        country,
        // Square root: a handful of sites still shows next to a big country.
        blend(tone, colors.surface, 0.3 + 0.7 * Math.sqrt(sites / max)),
      );
    fill.push(colors.land);
    return {
      version: 8,
      sources: { countries: { type: "geojson", data: outline } },
      layers: [
        {
          id: "background",
          type: "background",
          paint: { "background-color": "rgba(0, 0, 0, 0)" },
        },
        {
          id: "countries",
          type: "fill",
          source: "countries",
          // Antarctica only adds a band of white along the bottom.
          filter: ["!=", ["get", "iso2"], "AQ"],
          paint: {
            // A match needs at least one country: with none, all land is plain.
            "fill-color": (values.length ? fill : colors.land) as never,
            "fill-outline-color": colors.surface,
          },
        },
      ],
    };
    // values is derived from group and view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outline, view, group, colors, tone, max]);

  const filterBy = (country: string) =>
    insightsHref(
      ...groups.map((other, index) =>
        index === selected
          ? [...other.tags, `${views[view].tag}:${country.toLowerCase()}`]
          : other.tags,
      ),
    );

  return (
    <Card className="gap-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          selectedKey={view}
          onSelectionChange={(key) => setView(key as View)}
          variant="secondary"
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="Map view">
              {(Object.keys(views) as View[]).map((key) => (
                <Tabs.Tab key={key} id={key} className="whitespace-nowrap">
                  {views[key].label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
        {groups.length > 1 && (
          <GroupSegment
            names={groups.map((item) => item.name)}
            selected={selected}
            onSelect={setSelected}
          />
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {/* A short list beside a tall map leaves the column empty. */}
        <div
          className={`relative h-72 w-full overflow-hidden rounded-xl bg-surface-secondary ${values.length > 4 ? "md:h-[22rem]" : "md:h-64"}`}
        >
          {mapStyle && (
            <Map
              key={view + selected + colors?.land}
              aria-label={`World map of ${group.name} by country: ${views[view].label.toLowerCase()}`}
              mapStyle={mapStyle}
              workerUrl="/maps/maplibre-gl-worker.mjs"
              center={[12, 30]}
              zoom={0.55}
              minZoom={0.3}
              maxZoom={5}
              renderWorldCopies={false}
              attributionControl={false}
            >
              <Map.Controls>
                <Map.ZoomControl />
              </Map.Controls>
            </Map>
          )}
        </div>
        <div className="grid content-start gap-1">
          {values.length ? (
            <ol className="grid list-none gap-0.5 p-0">
              {values.slice(0, listed).map(({ country, sites }, rank) => {
                const name = regionNames.of(country) ?? country;
                return (
                  <li key={country}>
                    <Link
                      href={filterBy(country)}
                      scroll={false}
                      aria-label={`${name}: ${sites} of ${total} sites. Filter by it.`}
                      className="grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,0.9fr)_2rem] items-center gap-2 rounded-lg px-2 py-1.5 text-sm no-underline transition-colors hover:bg-default/60"
                    >
                      <span className="text-xs text-muted tabular-nums">
                        {rank + 1}
                      </span>
                      <span className="truncate">{name}</span>
                      <Meter
                        aria-hidden="true"
                        size="sm"
                        color={groupColor(selected)}
                        value={(sites / max) * 100}
                      >
                        <Meter.Track>
                          <Meter.Fill />
                        </Meter.Track>
                      </Meter>
                      <span className="text-end text-muted tabular-nums">
                        {sites}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="px-2 text-sm text-muted">No country known yet.</p>
          )}
          {values.length > listed && (
            <p className="px-2 pt-1 text-xs text-muted">
              And {values.length - listed} more on the map.
            </p>
          )}
          {values.length > 0 && values.length < 4 && (
            <p className="px-2 pt-1 text-xs text-muted">
              Only {values.length}{" "}
              {values.length === 1 ? "country" : "countries"} so far.
            </p>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">
        {views[view].note} Pick a country in the list to filter by it.
      </p>
    </Card>
  );
}

/** Which compared group a section shows, as a Segment. */
export function GroupSegment({
  names,
  selected,
  onSelect,
}: {
  names: string[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <Segment
      size="sm"
      aria-label="Group"
      selectedKey={String(selected)}
      onSelectionChange={(key) => onSelect(Number(key))}
    >
      {names.map((name, index) => (
        <Segment.Item key={index} id={String(index)}>
          <span className="inline-flex max-w-36 items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${groupDot(index)}`}
            />
            <span className="truncate">{name}</span>
          </span>
        </Segment.Item>
      ))}
    </Segment>
  );
}
