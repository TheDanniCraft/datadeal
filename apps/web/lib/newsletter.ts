import { appOrigin, siteConfig, type SiteConfig } from "@datadeal/config";
import { mailHtml } from "@datadeal/database";
import { articles } from "./articles";
import { turnstileSecret } from "./turnstile";

type Env = Record<string, string | undefined>;
type Announced = {
  slug: string;
  title: string;
  description: string;
  topic: string;
  minutes: number;
};

/** useSend's API for the newsletter, or null while it is switched off. */
function service(env: Env, site: SiteConfig) {
  const key = env.USESEND_API_KEY?.trim();
  if (
    !site.newsletter ||
    site.mail.transport !== "usesend" ||
    !key ||
    !turnstileSecret(env, site)
  )
    return null;
  return {
    contactBookId: site.newsletter.contactBookId,
    post: (path: string, body: object) =>
      fetch(new URL(path, site.mail.usesendEndpoint), {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      }),
  };
}

/** Whether readers can sign up for new articles by email. */
export function newsletterOpen(
  env: Env = process.env,
  site: SiteConfig = siteConfig(),
) {
  return site.mail.transport === "local"
    ? site.newsletter !== null
    : service(env, site) !== null;
}

/** The public key for the form's check, or null while nobody can sign up. */
export const newsletterSiteKey = () =>
  newsletterOpen() ? siteConfig().newsletter!.turnstileSiteKey : null;

/**
 * Adds an address to the newsletter. useSend then asks its owner to confirm;
 * until they do, the address gets nothing else.
 */
export async function subscribe(
  email: string,
  env: Env = process.env,
  site: SiteConfig = siteConfig(),
) {
  if (site.mail.transport === "local") return;
  const newsletter = service(env, site);
  if (!newsletter) throw new Error("The newsletter is off");
  const response = await newsletter.post(
    `contactBooks/${newsletter.contactBookId}/contacts`,
    { email },
  );
  await response.body?.cancel().catch(() => {});
  if (!response.ok) throw new Error("Sign-up failed");
}

/** The mail about new articles: the newest one large, the others below it. */
export function announcement(fresh: readonly Announced[], origin: string) {
  const [first, ...others] = fresh;
  const subject = others.length
    ? `${first.title}${/[.?!]$/.test(first.title) ? " And" : ", and"} ${others.length} more`
    : first.title;
  const preview = others.length
    ? others.map(({ title }) => title).join(" · ")
    : first.description;
  return {
    subject,
    previewText: preview,
    html: mailHtml({
      preview,
      heading: subject,
      paragraphs: [],
      // Counts visits from the newsletter as a whole, and every reader gets the
      // same pictures: nothing here tells readers apart.
      stories: fresh.map((article) => ({
        title: article.title,
        text: article.description,
        href: `${origin}/articles/${article.slug}?utm_source=newsletter`,
        image: `${origin}/article-art/${article.slug}.png`,
        label: `${article.topic} · ${article.minutes} min read`,
      })),
      footer:
        "You get this mail because you signed up for new articles on DataDeal.",
      // useSend puts each reader's own link here and refuses mails without it.
      footerLink: {
        label: "Unsubscribe",
        href: "{{usesend_unsubscribe_url}}",
      },
    }),
  };
}

export type AnnouncementStore = {
  claimUnannouncedArticles(slugs: readonly string[]): Promise<string[]>;
  releaseArticles(slugs: readonly string[]): Promise<void>;
};

/**
 * Mails readers about articles that went online since the last time. Returns
 * how many were announced.
 */
export async function announceNewArticles(
  store: AnnouncementStore,
  env: Env = process.env,
  site: SiteConfig = siteConfig(),
  published: readonly Announced[] = articles,
) {
  const newsletter = service(env, site);
  if (!newsletter) return 0;
  const claimed = new Set(
    await store.claimUnannouncedArticles(published.map(({ slug }) => slug)),
  );
  if (!claimed.size) return 0;
  const fresh = published.filter(({ slug }) => claimed.has(slug));
  const mail = announcement(fresh, appOrigin());
  // When no answer arrives the mail may still have gone out, so the articles
  // stay claimed: a missed mail is better than the same one twice.
  const response = await newsletter.post("campaigns", {
    name: `Articles: ${mail.subject}`,
    from: site.mail.from,
    contactBookId: newsletter.contactBookId,
    sendNow: true,
    ...mail,
  });
  await response.body?.cancel().catch(() => {});
  if (!response.ok) {
    await store.releaseArticles([...claimed]);
    throw new Error(`Newsletter refused with status ${response.status}`);
  }
  return fresh.length;
}
