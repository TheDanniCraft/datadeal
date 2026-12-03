"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Avatar,
  Button,
  Card,
  Chip,
  CloseButton,
  Tooltip,
  buttonVariants,
} from "@heroui/react";
import { linkVariants } from "@heroui/styles";
import { companySlug } from "@datadeal/contracts";
import { EmptyState as Empty, Segment } from "@heroui-pro/react";
import { insightsHref, tagLabel } from "../../lib/insight-tags";
import type { WebNetwork, WebNode } from "../../lib/web-network";
import { groupDot } from "./group-tone";

type View = { x: number; y: number; k: number };

const minZoom = 0.15;
const maxZoom = 4;
/** Labels show once a node is drawn at least this many pixels wide. */
const labelAt = 34;

/** The first host's favicon; the server tries the others in turn. */
const favicon = ([host = "", ...also]: readonly string[]) =>
  "/api/v1/domains/" +
  encodeURIComponent(host) +
  "/favicon" +
  (also.length
    ? "?" + new URLSearchParams(also.map((other) => ["also", other]))
    : "");

/** An icon-only graph control, named by a tooltip. */
function CanvasControl({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip delay={300} closeDelay={0}>
      <Button
        size="sm"
        variant="secondary"
        isIconOnly
        aria-label={label}
        onPress={onPress}
      >
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {children}
        </svg>
      </Button>
      <Tooltip.Content showArrow>
        <Tooltip.Arrow />
        <p className="text-xs">{label}</p>
      </Tooltip.Content>
    </Tooltip>
  );
}

function NodeIcon({
  node,
  className,
}: {
  node: Pick<WebNode, "icons" | "label">;
  className: string;
}) {
  return (
    <Avatar
      aria-hidden="true"
      color="accent"
      variant="soft"
      className={className}
    >
      <Avatar.Image
        className="size-full bg-white object-contain p-[16%]"
        alt=""
        src={favicon(node.icons)}
      />
      <Avatar.Fallback className="text-xs font-semibold uppercase">
        {node.label[0]}
      </Avatar.Fallback>
    </Avatar>
  );
}

function RatingChip({ node }: { node: WebNode }) {
  if (!node.grade) return null;
  return (
    <Chip
      size="sm"
      data-rating={node.grade.toLowerCase()}
      className="bg-[color-mix(in_oklab,var(--rating,var(--muted))_14%,var(--surface))] text-[var(--rating,var(--muted))]"
    >
      <Chip.Label className="font-semibold tabular-nums">
        {node.score ?? "–"}/100 · {node.grade}
      </Chip.Label>
    </Chip>
  );
}

/**
 * How the scanned web is connected: every scanned site and the outside
 * services several of them load, on a canvas to drag, zoom and search.
 * Sites are ringed in their rating's colour; services grow with the number
 * of sites that load them. Selecting one lights up its connections.
 */
export function WebCanvas({
  groups,
}: {
  groups: {
    name: string;
    tags: string[];
    total: number;
    network: WebNetwork;
  }[];
}) {
  const [group, setGroup] = useState(0);
  const { network, tags, total } = groups[group] ?? groups[0];
  const frame = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>();
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: View; distance?: number } | null>(null);

  const byId = useMemo(
    () => new Map(network.nodes.map((node) => [node.id, node])),
    [network],
  );
  const neighbours = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const { source, target } of network.links) {
      if (!map.has(source)) map.set(source, new Set());
      if (!map.has(target)) map.set(target, new Set());
      map.get(source)!.add(target);
      map.get(target)!.add(source);
    }
    return map;
  }, [network]);

  /**
   * The whole network in view. On narrow screens that makes the nodes too
   * small to tap, so it opens zoomed in on the middle instead.
   */
  const fit = useCallback(() => {
    const box = frame.current;
    if (!box || !network.width) return;
    const whole = Math.min(
      box.clientWidth / network.width,
      box.clientHeight / network.height,
      1.4,
    );
    const k = box.clientWidth < 640 ? Math.max(whole, 0.6) : whole;
    setView({
      k,
      x: box.clientWidth / 2 - (network.width / 2) * k,
      y: box.clientHeight / 2 - (network.height / 2) * k,
    });
  }, [network]);
  useEffect(() => {
    fit();
    setSelected(null);
  }, [fit]);
  useEffect(() => {
    const onChange = () => {
      setFullscreen(document.fullscreenElement === shell.current);
      requestAnimationFrame(fit);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [fit]);

  const zoomAt = useCallback(
    (factor: number, px?: number, py?: number) =>
      setView((current) => {
        const box = frame.current;
        if (!current || !box) return current;
        const k = Math.min(maxZoom, Math.max(minZoom, current.k * factor));
        const x = px ?? box.clientWidth / 2;
        const y = py ?? box.clientHeight / 2;
        return {
          k,
          x: x - ((x - current.x) * k) / current.k,
          y: y - ((y - current.y) * k) / current.k,
        };
      }),
    [],
  );
  // Scrolling zooms at the pointer, like the map. React's wheel listener is
  // passive, so the page would scroll too; this one can stop it.
  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      zoomAt(
        Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0015)),
        event.clientX - rect.left,
        event.clientY - rect.top,
      );
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  /** Centres a node and selects it. */
  const focus = (id: string) => {
    const node = byId.get(id);
    const box = frame.current;
    setSelected(id);
    if (!node || !box) return;
    setView((current) => {
      const k = Math.max(current?.k ?? 1, 1.1);
      return {
        k,
        x: box.clientWidth / 2 - node.x * k,
        y: box.clientHeight / 2 - node.y * k,
      };
    });
  };

  const active = selected ?? hovered;
  const lit = active ? neighbours.get(active) : undefined;
  const current = selected ? byId.get(selected) : undefined;
  const k = view?.k ?? 1;
  const sites = network.nodes.filter((node) => node.kind === "site").length;
  const services = network.nodes.length - sites;

  // Labels that would overlap on screen give way: the active node and its
  // neighbours first, then scanned sites, then the biggest circles.
  const labelled = new Set<string>();
  const placed: [number, number, number, number][] = [];
  const wanted = network.nodes
    .filter(
      (node) =>
        node.id === active ||
        node.id === selected ||
        (selected && lit?.has(node.id)) ||
        node.r * 2 * k >= labelAt,
    )
    .sort(
      (a, b) =>
        Number(b.id === active) - Number(a.id === active) ||
        Number(lit?.has(b.id) ?? false) - Number(lit?.has(a.id) ?? false) ||
        Number(b.kind === "site") - Number(a.kind === "site") ||
        b.r - a.r,
    );
  for (const node of wanted) {
    // Screen pixels: text-xs is about 6.5px a character, at most max-w-48.
    const width = Math.min(192, node.label.length * 6.5 + 8);
    const box: [number, number, number, number] = [
      node.x * k - width / 2,
      (node.y + node.r) * k + 4,
      node.x * k + width / 2,
      (node.y + node.r) * k + 20,
    ];
    const hits = ([left, top, right, bottom]: number[]) =>
      box[0] < right && box[2] > left && box[1] < bottom && box[3] > top;
    if (
      node.id !== active &&
      (placed.some(hits) ||
        // Nor under another circle.
        network.nodes.some(
          (other) =>
            other !== node &&
            hits([
              (other.x - other.r) * k,
              (other.y - other.r) * k,
              (other.x + other.r) * k,
              (other.y + other.r) * k,
            ]),
        ))
    )
      continue;
    placed.push(box);
    labelled.add(node.id);
  }

  // What the selected node connects to, strongest first.
  const linked = current
    ? [...(neighbours.get(current.id) ?? [])]
        .map((id) => byId.get(id)!)
        .sort((a, b) => b.loadedBy - a.loadedBy || a.id.localeCompare(b.id))
    : [];
  // For a service: the other services its sites load most.
  const together = (() => {
    if (!current || current.kind !== "service") return [];
    const counts = new Map<string, number>();
    for (const site of linked)
      for (const other of neighbours.get(site.id) ?? [])
        if (other !== current.id)
          counts.set(other, (counts.get(other) ?? 0) + 1);
    return [...counts]
      .filter(([id]) => byId.get(id)?.kind === "service")
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5);
  })();

  if (!network.nodes.length)
    return (
      <Card className="p-6">
        <Empty>
          <Empty.Header>
            <Empty.Title>No connections to draw yet</Empty.Title>
            <Empty.Description>
              None of these sites shares an outside service with another.
            </Empty.Description>
          </Empty.Header>
        </Empty>
      </Card>
    );

  return (
    <div
      ref={shell}
      className={`grid gap-2 ${fullscreen ? "bg-background p-3" : ""}`}
    >
      <div
        ref={frame}
        role="group"
        aria-label="Network of scanned sites and the services they share"
        className={`relative cursor-grab touch-none overflow-hidden rounded-2xl border border-separator bg-surface-secondary bg-[radial-gradient(circle,color-mix(in_oklab,var(--muted)_28%,transparent)_1px,transparent_1.5px)] bg-size-[22px_22px] select-none active:cursor-grabbing ${fullscreen ? "h-[calc(100vh-1.5rem)]" : "h-[32rem] md:h-[40rem]"}`}
        onPointerDown={(event) => {
          if (
            (event.target as Element).closest(
              "button, input, [role=button], [role=dialog], [data-canvas-ui]",
            )
          )
            return;
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          event.currentTarget.setPointerCapture(event.pointerId);
          const points = [...pointers.current.values()];
          gesture.current = view
            ? {
                view,
                distance:
                  points.length === 2
                    ? Math.hypot(
                        points[0].x - points[1].x,
                        points[0].y - points[1].y,
                      )
                    : undefined,
              }
            : null;
        }}
        onPointerMove={(event) => {
          const start = pointers.current.get(event.pointerId);
          if (!start || !gesture.current) return;
          const points = [...pointers.current.entries()];
          if (points.length === 2 && gesture.current.distance) {
            // Pinch: zoom by the change in finger distance, at their middle.
            pointers.current.set(event.pointerId, {
              x: event.clientX,
              y: event.clientY,
            });
            const [a, b] = [...pointers.current.values()];
            const rect = event.currentTarget.getBoundingClientRect();
            const base = gesture.current.view;
            const k = Math.min(
              maxZoom,
              Math.max(
                minZoom,
                (base.k * Math.hypot(a.x - b.x, a.y - b.y)) /
                  gesture.current.distance,
              ),
            );
            const mx = (a.x + b.x) / 2 - rect.left;
            const my = (a.y + b.y) / 2 - rect.top;
            setView({
              k,
              x: mx - ((mx - base.x) * k) / base.k,
              y: my - ((my - base.y) * k) / base.k,
            });
            return;
          }
          const base = gesture.current.view;
          setView({
            k: base.k,
            x: base.x + event.clientX - start.x,
            y: base.y + event.clientY - start.y,
          });
        }}
        onPointerUp={(event) => {
          const start = pointers.current.get(event.pointerId);
          pointers.current.delete(event.pointerId);
          // A click on empty canvas clears the selection.
          if (
            start &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4 &&
            !pointers.current.size
          )
            setSelected(null);
          const rest = [...pointers.current.values()][0];
          gesture.current = rest && view ? { view } : null;
          if (rest) pointers.current.set([...pointers.current.keys()][0], rest);
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          gesture.current = null;
        }}
      >
        {view && (
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: network.width,
              height: network.height,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
            }}
          >
            <svg
              aria-hidden="true"
              className="absolute inset-0 overflow-visible"
              width={network.width}
              height={network.height}
            >
              {network.links.map(({ source, target, kind }) => {
                const a = byId.get(source)!;
                const b = byId.get(target)!;
                const on = active === source || active === target;
                return (
                  <line
                    key={source + ">" + target}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    className={
                      on
                        ? "stroke-accent"
                        : active
                          ? "stroke-muted opacity-10"
                          : "stroke-muted opacity-35"
                    }
                    strokeWidth={on ? 2 : 1.25}
                    // Only named in the policy: dashed. A site joining the
                    // company that owns it: dotted.
                    strokeDasharray={
                      kind === "declared"
                        ? "6 5"
                        : kind === "owner"
                          ? "1.5 4"
                          : undefined
                    }
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
            {network.nodes.map((node) => {
              const isActive = node.id === active;
              const near = lit?.has(node.id) ?? false;
              const dim = active && !isActive && !near;
              const size = node.r * 2;
              const label = labelled.has(node.id);
              return (
                <div
                  key={node.id}
                  className={`absolute -translate-1/2 transition-opacity ${dim ? "opacity-25" : ""}`}
                  style={{ left: node.x, top: node.y }}
                >
                  <Tooltip
                    delay={200}
                    closeDelay={0}
                    isDisabled={Boolean(label)}
                  >
                    <Tooltip.Trigger
                      aria-label={
                        node.kind === "site"
                          ? `${node.label}, scanned site, ${node.score ?? "unrated"} out of 100`
                          : `${node.label}, used by ${node.loadedBy} sites`
                      }
                      className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      onClick={() =>
                        setSelected((was) => (was === node.id ? null : node.id))
                      }
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        setSelected((was) =>
                          was === node.id ? null : node.id,
                        );
                      }}
                      onPointerEnter={() => setHovered(node.id)}
                      onPointerLeave={() =>
                        setHovered((was) => (was === node.id ? null : was))
                      }
                    >
                      <span
                        data-rating={node.grade?.toLowerCase()}
                        className={`grid cursor-pointer rounded-full bg-surface shadow-sm ${node.kind === "site" ? "ring-3 ring-[var(--rating,var(--muted))]" : "ring-1 ring-border"} ${node.id === selected ? "outline-2 outline-offset-3 outline-accent" : ""}`}
                        style={{ width: size, height: size }}
                      >
                        <NodeIcon node={node} className="size-full" />
                      </span>
                    </Tooltip.Trigger>
                    <Tooltip.Content showArrow>
                      <Tooltip.Arrow />
                      <p className="text-xs">{node.label}</p>
                    </Tooltip.Content>
                  </Tooltip>
                  {label && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-full left-1/2 mt-1 w-max max-w-48 origin-top truncate rounded-md bg-surface/85 px-1 text-xs leading-tight ${node.kind === "site" ? "font-medium text-foreground" : "text-muted"}`}
                      // Labels stay readable at every zoom level.
                      style={{ transform: `translateX(-50%) scale(${1 / k})` }}
                    >
                      {node.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* The selected node, floating over the canvas. */}
        <div
          data-canvas-ui
          className="pointer-events-none absolute top-3 right-3 bottom-16 left-3 flex max-w-sm flex-col gap-2"
        >
          {current && (
            <Card className="pointer-events-auto min-h-0 shrink gap-3 overflow-y-auto p-4 shadow-lg">
              <div className="flex items-start gap-3">
                <NodeIcon
                  node={current}
                  className="size-10 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <Card.Title className="truncate text-base font-semibold">
                    {current.label}
                  </Card.Title>
                  <Card.Description className="text-xs">
                    {current.kind === "site"
                      ? current.category
                        ? tagLabel("category:" + current.category)
                        : "Scanned site"
                      : `${current.purposes.length ? current.purposes.map((purpose) => tagLabel("purpose:" + purpose)).join(" · ") + " · " : ""}used by ${current.loadedBy} of ${sites} sites`}
                  </Card.Description>
                </div>
                <CloseButton
                  aria-label="Close"
                  onPress={() => setSelected(null)}
                />
              </div>
              {current.kind === "site" && (
                <div className="flex flex-wrap items-center gap-2">
                  <RatingChip node={current} />
                  {current.loadedBy > 0 && (
                    <span className="text-xs text-muted">
                      Also loaded by {current.loadedBy} other{" "}
                      {current.loadedBy === 1 ? "site" : "sites"}
                    </span>
                  )}
                </div>
              )}
              {current.kind === "service" && current.domains.length > 1 && (
                <p className="text-xs text-muted">
                  Its domains: {current.domains.join(", ")}
                </p>
              )}
              {current.platforms.length > 0 && (
                <p className="text-xs text-muted">
                  Hosted on{" "}
                  {current.platforms
                    .map(({ domain, company }) => `${domain} (${company})`)
                    .join(", ")}
                  : the browser sends its requests to that hosting
                  platform&apos;s servers.
                </p>
              )}
              <div className="grid gap-1">
                <p className="text-xs font-medium text-muted">
                  {current.kind === "site"
                    ? `Shares ${linked.length} ${linked.length === 1 ? "connection" : "connections"} with other sites${current.solo ? ` · ${current.solo} more only it loads` : ""}`
                    : `Used by`}
                </p>
                <ul className="flex list-none flex-wrap gap-1.5 p-0">
                  {linked.slice(0, 24).map((node) => (
                    <li key={node.id}>
                      <Button
                        size="sm"
                        variant="tertiary"
                        className="h-7 min-w-0 gap-1.5 px-2 text-xs"
                        onPress={() => focus(node.id)}
                      >
                        <NodeIcon node={node} className="size-4 rounded-sm" />
                        {node.label}
                      </Button>
                    </li>
                  ))}
                  {linked.length > 24 && (
                    <li className="self-center text-xs text-muted">
                      +{linked.length - 24} more
                    </li>
                  )}
                </ul>
              </div>
              {together.length > 0 && (
                <p className="text-xs text-muted">
                  Its sites also load{" "}
                  {together.map(([id, count], index) => (
                    <span key={id}>
                      {index > 0 && ", "}
                      <button
                        type="button"
                        className={linkVariants().base({ className: "inline" })}
                        onClick={() => focus(id)}
                      >
                        {byId.get(id)?.label ?? id}
                      </button>{" "}
                      ({count})
                    </span>
                  ))}
                  .
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {current.kind === "site" ? (
                  <Link
                    href={"/report/" + encodeURIComponent(current.id)}
                    className={buttonVariants({
                      size: "sm",
                      variant: "primary",
                    })}
                  >
                    Open report
                  </Link>
                ) : (
                  <Link
                    href={insightsHref([
                      ...tags,
                      current.id.startsWith("company:")
                        ? "company:" + companySlug(current.label)
                        : "provider:" + current.id,
                    ])}
                    scroll={false}
                    className={buttonVariants({
                      size: "sm",
                      variant: "primary",
                    })}
                  >
                    Filter insights by it
                  </Link>
                )}
              </div>
            </Card>
          )}
        </div>

        {groups.length > 1 && (
          <div data-canvas-ui className="absolute top-3 right-3">
            <Segment
              size="sm"
              aria-label="Group"
              selectedKey={String(group)}
              onSelectionChange={(key) => setGroup(Number(key))}
            >
              {groups.map((item, index) => (
                <Segment.Item key={index} id={String(index)}>
                  <span className="inline-flex max-w-32 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`size-2 shrink-0 rounded-full ${groupDot(index)}`}
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                </Segment.Item>
              ))}
            </Segment>
          </div>
        )}

        <div data-canvas-ui className="absolute right-3 bottom-3 flex gap-1">
          <CanvasControl label="Zoom out" onPress={() => zoomAt(1 / 1.3)}>
            <path d="M5 12h14" />
          </CanvasControl>
          <CanvasControl label="Zoom in" onPress={() => zoomAt(1.3)}>
            <path d="M5 12h14M12 5v14" />
          </CanvasControl>
          <CanvasControl label="Fit to view" onPress={fit}>
            {/* A frame around a dot: everything back in view. */}
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 11v2" />
          </CanvasControl>
          <CanvasControl
            label={fullscreen ? "Leave full screen" : "Full screen"}
            onPress={() =>
              fullscreen
                ? document.exitFullscreen()
                : shell.current?.requestFullscreen()
            }
          >
            {/* Arrows out to grow, arrows in to shrink. */}
            {fullscreen ? (
              <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
            ) : (
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            )}
          </CanvasControl>
        </div>
      </div>
      <p className="text-xs text-muted">
        {sites} sites and {services} companies and services that two or more of
        them use
        {total > sites
          ? ` (the ${sites} best-connected of ${total} sites)`
          : ""}
        . A company&apos;s domains are one circle, which grows with the sites
        that use it; sites are ringed in their rating&apos;s colour. Solid lines
        were seen in the browser, dashed ones are only named in the privacy
        policy, dotted ones join a scanned site to the company that owns it.
        Drag to move, scroll or pinch to zoom, and select one to see its
        connections.
      </p>
    </div>
  );
}
