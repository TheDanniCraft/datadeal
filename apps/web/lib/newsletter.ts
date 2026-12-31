import { appOrigin, siteConfig, type SiteConfig } from "@datadeal/config";
import { mailHtml } from "@datadeal/database";
import { articles } from "./articles";
import { turnstileSecret } from "./turnstile";

type Env = Record<string, string | undefined>;
type Announced = { slug: string; title: string; description: string };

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

/** The mail about one new article, or about several at once. */
export function announcement(fresh: readonly Announced[], origin: string) {
  const [first] = fresh;
  const single = fresh.length === 1;
  const subject = single ? first.title : `${fresh.length} new articles`;
  return {
    subject,
    previewText: single
      ? first.description
      : fresh.map((article) => article.title).join(" · "),
    html: mailHtml({
      preview: single ? first.description : first.title,
      heading: subject,
      paragraphs: [
        single ? first.description : "There is something new to read:",
      ],
      details: single ? undefined : fresh.map((article) => article.title),
      action: {
        label: single ? "Read the article" : "See the articles",
        // Counts visits from the newsletter as a whole, without a number for
        // each reader.
        href: `${origin}/articles${single ? `/${first.slug}` : ""}?utm_source=newsletter`,
      },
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
