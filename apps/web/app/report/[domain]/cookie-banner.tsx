"use client";

import { Card, Chip, Link, Popover } from "@heroui/react";
import type {
  ConsentBanner,
  ConsentBannerControl,
  ScanReport,
} from "@datadeal/contracts";
import {
  bannerChecks,
  consentNeeded,
  type BannerCheck,
} from "@datadeal/scoring";

const edpbReport =
  "https://www.edpb.europa.eu/system/files/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf";

/** The scanner's browser is 1280 px wide; font sizes are drawn relative to it. */
const scannerWidth = 1280;

const placementLabel: Record<ConsentBanner["placement"], string> = {
  bottom: "along the bottom of the page",
  top: "along the top of the page",
  center: "in the middle of the page",
  corner: "in a corner of the page",
  inline: "inside the page",
};

const statusLabel: Record<BannerCheck["status"], string> = {
  pass: "Pass",
  fail: "Fail",
  unmeasured: "Not measured",
};

const statusColor = {
  pass: "success",
  fail: "danger",
  unmeasured: "default",
} as const;

function rgb(color?: string) {
  const match = color?.match(
    /rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*([\d.]+))?/,
  );
  if (!match) return undefined;
  return {
    channels: match.slice(1, 4).map(Number),
    alpha: match[4] === undefined ? 1 : Number(match[4]),
  };
}

function isTransparent(color?: string) {
  if (!color || color === "transparent") return true;
  const parsed = rgb(color);
  return parsed ? parsed.alpha < 0.1 : false;
}

/** Light or dark text that stays readable on the banner's own colour. */
function textOn(background?: string) {
  const parsed = rgb(background);
  if (!parsed || parsed.alpha < 0.5) return "#1f2328";
  const [r, g, b] = parsed.channels.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1f2328" : "#f6f8fa";
}

const signed = (points: number) => (points > 0 ? "+" : "−") + Math.abs(points);

function rejectLine(banner: ConsentBanner) {
  const steps = banner.rejectSteps.join(" → ");
  switch (banner.rejectPath) {
    case "first_layer":
      return "Reject: one click, like accepting";
    case "second_layer":
      return "Reject: " + (steps || "Settings → Reject all");
    case "no_reject_all":
      return (
        "Reject: " +
        (steps || "no “Reject all”, purposes must be switched off one by one")
      );
    case "subscription":
      return "Reject: only with a paid subscription";
    case "not_followed":
      return "Reject: deeper than the scanner followed";
    case "no_choice":
      return "Reject: not possible, the banner only informs";
    default:
      return undefined;
  }
}

/** The controls worth drawing, in reading order. */
function drawnControls(banner: ConsentBanner) {
  return banner.controls
    .filter((control) => control.role !== "other")
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
    .slice(0, 5);
}

function describe(banner: ConsentBanner, controls: ConsentBannerControl[]) {
  const title = banner.heading ? ` titled “${banner.heading}”` : "";
  const parts = [
    `A cookie banner${title} ${placementLabel[banner.placement]}`,
    banner.blocksPage && "covering the page until a choice is made",
  ].filter(Boolean);
  const list = new Intl.ListFormat("en").format(
    controls.map(
      (c) => `“${c.label}” (${c.element === "link" ? "a link" : "a button"})`,
    ),
  );
  return (
    parts.join(", ") +
    (controls.length ? `, with ${list}.` : ", with no buttons recognised.")
  );
}

/** A control drawn where the scanner found it inside the banner. */
function Control({
  control,
  banner,
}: {
  control: ConsentBannerControl;
  banner: ConsentBanner["box"];
}) {
  const link = control.element === "link";
  const filled = !link && !isTransparent(control.background);
  const color = control.color ?? "currentColor";
  // Drawn around the centre of the captured box, never narrower than it, so a
  // label set in the minimum legible size still fits.
  const centreX =
    (control.box.x + control.box.w / 2 - banner.x) / (banner.w || 1);
  const centreY =
    (control.box.y + control.box.h / 2 - banner.y) / (banner.h || 1);
  return (
    <span
      className={
        "absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center px-[0.6cqw] leading-none font-medium whitespace-nowrap " +
        (link
          ? "underline underline-offset-2"
          : "rounded-[0.5cqw] border border-solid")
      }
      style={{
        left: Math.min(Math.max(centreX, 0.05), 0.95) * 100 + "%",
        top: Math.min(Math.max(centreY, 0.05), 0.95) * 100 + "%",
        minWidth: Math.min(control.box.w / (banner.w || 1), 1) * 100 + "%",
        minHeight: Math.min(control.box.h / (banner.h || 1), 1) * 100 + "%",
        fontSize: `max(${((control.fontSize ?? 14) / scannerWidth) * 100}cqw, 6px)`,
        color,
        background: filled ? control.background : "transparent",
        borderColor: link ? undefined : filled ? control.background : color,
      }}
    >
      {control.label}
    </span>
  );
}

/** Body text drawn as placeholder lines: the drawing is a visual reference. */
function TextLines({
  length,
  align,
  color,
}: {
  length: number;
  align: ConsentBanner["textAlign"];
  color: string;
}) {
  const lines = Math.min(Math.max(Math.round(length / 120), 1), 7);
  const widths = [96, 92, 98, 90, 94, 88, 70];
  return (
    <div
      className={
        "grid w-full gap-[1.1cqw] " +
        (align === "center"
          ? "justify-items-center"
          : align === "right"
            ? "justify-items-end"
            : "justify-items-start")
      }
    >
      {Array.from({ length: lines }, (_, index) => (
        <span
          key={index}
          className="block h-[0.9cqw] rounded-full opacity-25"
          style={{
            width:
              (index === lines - 1 && lines > 1 ? 55 : widths[index]) + "%",
            background: color,
          }}
        />
      ))}
    </div>
  );
}

/**
 * A neutral sketch of the banner drawn from the captured data: where it sat,
 * how large it was, its colour and where its controls were. The text is drawn
 * as lines; no pixels from the site.
 */
function Reconstruction({ banner }: { banner: ConsentBanner }) {
  const controls = drawnControls(banner);
  const background = isTransparent(banner.background)
    ? "#ffffff"
    : banner.background!;
  const ink = textOn(background);
  const box = {
    w: Math.max(banner.box.w, 0.2),
    h: Math.max(banner.box.h, 0.12),
  };
  const x = Math.min(banner.box.x, 1 - box.w);
  const y = Math.min(banner.box.y, 1 - box.h);
  // The text sits above the highest control.
  const textBottom = controls.length
    ? Math.min(
        ...controls.map((c) => (c.box.y - banner.box.y) / (banner.box.h || 1)),
      )
    : 0.9;
  const align = banner.textAlign;
  return (
    <figure className="grid gap-2">
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-lg border border-separator bg-[#e9e9ec]"
      >
        <div className="flex h-5 items-center gap-1 border-b border-[#d4d4d8] px-2">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1.5 rounded-full bg-[#b4b4bb]" />
          ))}
          <span className="ml-2 h-2 w-1/3 rounded-full bg-[#d4d4d8]" />
        </div>
        <div className="relative aspect-[16/10] overflow-hidden bg-[#f6f6f7] [container-type:size]">
          {/* Placeholder page: a header, a hero block and lines of text. */}
          <div className="absolute inset-x-0 top-0 h-[9%] bg-[#e4e4e7]" />
          <div className="absolute top-[16%] left-[6%] h-[30%] w-[52%] rounded-[1cqw] bg-[#e4e4e7]" />
          <div className="absolute top-[16%] right-[6%] grid w-[30%] gap-[2.2cqh]">
            {[100, 85, 92, 60].map((width) => (
              <span
                key={width}
                className="h-[2.4cqh] rounded-full bg-[#e4e4e7]"
                style={{ width: width + "%" }}
              />
            ))}
          </div>
          <div className="absolute inset-x-[6%] top-[54%] grid gap-[2.4cqh]">
            {[96, 88, 93, 70, 90, 80].map((width) => (
              <span
                key={width}
                className="h-[2.4cqh] rounded-full bg-[#e4e4e7]"
                style={{ width: width + "%" }}
              />
            ))}
          </div>
          {banner.blocksPage && (
            <div className="absolute inset-0 bg-black/45" />
          )}
          <div
            className="absolute overflow-hidden rounded-[0.6cqw] shadow-[0_0.3cqw_1.6cqw_rgb(0_0_0/0.18)]"
            style={{
              left: x * 100 + "%",
              top: y * 100 + "%",
              width: box.w * 100 + "%",
              height: box.h * 100 + "%",
              background,
              color: ink,
            }}
          >
            <div
              className={
                "absolute inset-x-[4%] top-[8%] flex flex-col gap-[1.4cqw] overflow-hidden " +
                (align === "center"
                  ? "items-center text-center"
                  : align === "right"
                    ? "items-end text-right"
                    : "items-start text-left")
              }
              style={{
                bottom: (1 - Math.max(textBottom, 0.3)) * 100 + 4 + "%",
              }}
            >
              {banner.heading && (
                <p className="max-w-full truncate text-[max(1.5cqw,7px)] leading-tight font-semibold">
                  {banner.heading}
                </p>
              )}
              <TextLines
                length={banner.text.length}
                align={align}
                color={ink}
              />
            </div>
            {controls.map((control, index) => (
              <Control key={index} control={control} banner={banner.box} />
            ))}
          </div>
        </div>
      </div>
      <figcaption className="text-xs text-muted">
        Reconstruction from the scan, not a screenshot
        {banner.platform && <> · {banner.platform}</>}
        {banner.tcf && <> · IAB consent framework</>}
      </figcaption>
    </figure>
  );
}

/** An item name with a dotted underline that opens what it is used for. */
function ItemName({ name, detail }: { name: string; detail: string }) {
  return (
    <Popover>
      <Popover.Trigger
        aria-label={`What ${name} is used for`}
        className="cursor-pointer rounded-sm font-mono text-[0.95em] underline decoration-muted decoration-dotted decoration-1 underline-offset-[0.2em] hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-focus"
      >
        {name}
      </Popover.Trigger>
      <Popover.Content className="max-w-72">
        <Popover.Dialog>
          <Popover.Arrow />
          <Popover.Heading className="font-mono text-sm">
            {name}
          </Popover.Heading>
          <p className="mt-1 text-sm text-muted">{detail}</p>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

/**
 * The cookie banner as the scanner saw it on the first homepage visit:
 * redrawn from structured data and graded against the fair-banner checklist
 * (docs/consent-banner-analysis.md).
 */
export function CookieBanner({
  report,
}: {
  report?: Pick<ScanReport, "consentBanner" | "storageInventory">;
}) {
  const banner = report?.consentBanner;
  const checks = report && bannerChecks(report);
  if (!banner || !checks) return null;
  // Checks the scanner couldn't measure are left out, not listed as gaps.
  const measured = checks.filter((check) => check.status !== "unmeasured");
  // A site that sets nothing needing consent passes every check by default;
  // say so instead of calling the banner fair.
  const noConsentNeeded = consentNeeded(report) === false;
  const fair = checks.some((check) => check.id === "fair_banner");
  const reject = rejectLine(banner);
  return (
    <section
      id="cookie-banner"
      className="mt-8 grid gap-3"
      aria-labelledby="cookie-banner-title"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="cookie-banner-title" className="text-xl font-semibold">
          Cookie banner
        </h2>
        {noConsentNeeded ? (
          <Chip size="sm" variant="soft">
            <Chip.Label>No consent needed</Chip.Label>
          </Chip>
        ) : (
          fair && (
            <Chip size="sm" variant="soft" color="success">
              <Chip.Label>Fair banner</Chip.Label>
            </Chip>
          )
        )}
      </div>
      <Card className="gap-4 p-4 sm:p-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
          <Reconstruction banner={banner} />
          <div className="grid gap-2 md:pt-6">
            {reject && <p className="text-base font-semibold">{reject}</p>}
            <p className="text-sm leading-relaxed text-muted">
              {describe(banner, drawnControls(banner))}
            </p>
          </div>
        </div>
        <ul
          aria-label="Fair banner checklist"
          className="grid list-none grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 p-0"
        >
          {measured.map((check) => (
            <li
              key={check.id}
              className="col-span-3 grid grid-cols-subgrid items-start border-b border-separator py-2 text-sm last:border-b-0"
            >
              <Chip
                size="sm"
                variant="soft"
                color={statusColor[check.status]}
                className="justify-self-start"
              >
                <Chip.Label>{statusLabel[check.status]}</Chip.Label>
              </Chip>
              <span>
                {check.text}
                {check.items?.map((item, index) => (
                  <span key={item.name}>
                    {index ? ", " : " "}
                    <ItemName {...item} />
                  </span>
                ))}
              </span>
              <span className="font-medium tabular-nums">
                {check.points !== 0 && (
                  <>
                    <span className="sr-only">Score effect </span>
                    {signed(check.points)}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-muted">
          Checked against the EU data protection authorities’ guidance for
          cookie banners. Not a legal verdict.{" "}
          <Link
            className="text-xs"
            href={edpbReport}
            target="_blank"
            rel="noopener noreferrer"
          >
            EDPB Cookie Banner Taskforce report
            <Link.Icon />
          </Link>
        </p>
      </Card>
    </section>
  );
}
