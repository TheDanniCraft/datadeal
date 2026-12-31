/** Who a part of a link is about. */
export type PartKind = "sharer" | "click" | "campaign" | "partner" | "needed";

export type LinkPart = { name: string; kind: PartKind; means: string };

const on = (host: string, ...sites: string[]) =>
  sites.some((site) => host === site || host.endsWith("." + site));

const clickIds: Record<string, string> = {
  gclid: "A number for your click on a Google ad",
  gbraid: "A number for a click on a Google ad",
  wbraid: "A number for a click on a Google ad",
  dclid: "A number for your click on a Google display ad",
  fbclid: "A number for your click on Facebook or Instagram",
  msclkid: "A number for your click on a Microsoft ad",
  ttclid: "A number for your click on a TikTok ad",
  twclid: "A number for your click on an X ad",
  mc_eid: "A number for one reader of a newsletter",
  mkt_tok: "A number for one reader of a newsletter",
  _hsenc: "A number for one reader of a newsletter",
};

function explain(host: string, name: string): Omit<LinkPart, "name"> {
  const youtube = on(host, "youtube.com", "youtu.be");
  if (
    (on(host, "instagram.com", "threads.net", "threads.com") &&
      /^(igsh|igshid|xmt)$/.test(name)) ||
    (youtube && /^(si|is)$/.test(name)) ||
    (on(host, "spotify.com") && name === "si")
  )
    return { kind: "sharer", means: "Points to whoever shared it" };
  if (
    on(host, "tiktok.com") &&
    /^(_t|_r|sender_device|is_from_webapp|share_.+|sec_user_id|u_code)$/.test(
      name,
    )
  )
    return { kind: "sharer", means: "Tells how and by whom it was shared" };
  if (Object.hasOwn(clickIds, name))
    return { kind: "click", means: clickIds[name]! };
  if (/^utm_/.test(name))
    return {
      kind: "campaign",
      means: "Which advert or newsletter you came from",
    };
  if (
    /(^|\.)amazon\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(host) &&
    name === "tag"
  )
    return { kind: "partner", means: "Who gets the commission" };
  return { kind: "needed", means: "Probably needed for the page" };
}

/** Links whose code sits in the path, where nothing can be cut off. */
function hiddenCode(url: URL) {
  return (
    on(url.hostname, "vm.tiktok.com", "vt.tiktok.com") ||
    (on(url.hostname, "tiktok.com") && url.pathname.startsWith("/t/")) ||
    (on(url.hostname, "instagram.com") && url.pathname.startsWith("/share/"))
  );
}

export type CleanedLink = {
  parts: readonly LinkPart[];
  clean: string;
  /** A short link: the code is the link itself. */
  short: boolean;
};

/** Takes a link apart and drops what only serves tracking. */
export function cleanLink(
  text: string,
  keepPartner: boolean,
): CleanedLink | undefined {
  const trimmed = text.trim();
  let url: URL;
  try {
    url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return undefined;
  }
  if (!url.hostname.includes(".")) return undefined;
  const parts = [...new Set(url.searchParams.keys())].map((name) => ({
    name,
    ...explain(url.hostname, name),
  }));
  for (const { name, kind } of parts)
    if (kind !== "needed" && !(kind === "partner" && keepPartner))
      url.searchParams.delete(name);
  return { parts, clean: url.href, short: hiddenCode(url) };
}
