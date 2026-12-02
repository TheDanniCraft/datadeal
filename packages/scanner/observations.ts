import {
  domain,
  outsideDomainLimit,
  type PolicyTopic,
} from "@datadeal/contracts";
import {
  mentionsSelfHosting,
  plausibleVendorHost,
  supportsDeclaredHost,
} from "@datadeal/contracts/hosting-disclosure";
import type { CheerioAPI } from "cheerio";
import {
  advertisingReferrals,
  type AdvertisingList,
  type DirectoryLink,
} from "./advertising-referrals";

const policyHeadings: [PolicyTopic, RegExp][] = [
  [
    "purpose",
    /^we (?:do not|don['’]t|never) track (?:you|visitors) (?:through|with|using) cookies\b/i,
  ],
  [
    "sharing",
    /^we (?:do not|don['’]t|never) (?:sell|share) (?:your )?personal (?:information|data)\b/i,
  ],
  [
    "collection",
    /^we (?:do not|don['’]t|never) (?:save|store|collect)(?: or share)? your (?:search|browsing)\b/i,
  ],
  [
    "transfers",
    /international transfers?|where (?:in the world )?(?:is|are) (?:your )?(?:personal )?(?:data|information) transferred|drittland|drittländer/i,
  ],
  [
    "retention",
    /\b(?:retention|retain(?:ing)? (?:your |personal )?(?:data|information)|how long|speicherdauer|aufbewahrungsdauer)\b/i,
  ],
  [
    "contact",
    /data protection officer|\bDPO\b|datenschutzbeauftragte[nr]?\b|kontaktdaten des (?:für die verarbeitung )?verantwortlichen|contact (?:details|information) of the (?:data )?controller|how to contact us|wie sie uns erreichen|^(?:the )?controller and contact$|^verantwortliche stelle\b/i,
  ],
  [
    "transfers",
    /(?:recipients?|transfers?|processing) outside (?:of )?the (?:EU|EEA|European)|third countr(?:y|ies)|empfänger au(?:ß|ss)erhalb der (?:EU|EWR)|au(?:ß|ss)erhalb der (?:EU|EWR|europäischen union)/i,
  ],
  [
    "retention",
    /dauer der (?:daten)?speicherung|(?:daten)?speicherung (?:und|&) löschung|löschung (?:ihrer|der|von) daten|how long (?:we|do we) (?:keep|store|retain)/i,
  ],
  // "Purposes of processing, legal bases and …" is about the purposes first.
  [
    "purpose",
    /^(?:zwecke? der (?:daten)?verarbeitung|purposes? of (?:the )?processing)/i,
  ],
  ["legal_basis", /legal bas[ie]s|rechtsgrundlagen?/i],
  [
    "rights",
    /your rights|ihre rechte|deine rechte|betroffenenrechte|rights of (?:the )?data subjects?/i,
  ],
  [
    "sharing",
    /kategorien von empfängern|categories of recipients|empfänger(?:kategorien)?$/i,
  ],
  [
    "collection",
    /\bhow (?:is|was) (?:your )?(?:personal )?(?:data|information) collected\b/i,
  ],
  [
    "sharing",
    /\b(?:disclosures? of (?:your )?personal (?:data|information)|how (?:do )?we share (?:your )?(?:personal )?(?:data|information))\b/i,
  ],
  [
    "purpose",
    /\bwhy (?:do )?we collect (?:your )?(?:personal )?(?:data|information)\b/i,
  ],
  [
    "sharing",
    /\b(?:sharing|(?:advertising|marketing) (?:vendors?|partners?|recipients?)|werbepartner|who (?:do )?we share (?:your )?(?:personal )?(?:data|information) with|google shares your information|external processing|recipients and transfers|optional booking embed|disclosing (?:your )?personal (?:data|information)|datenweitergabe|weitergabe (?:von |ihrer )?(?:personenbezogener |personenbezogenen )?daten|empfänger (?:der|ihrer) daten|drittanbieter|weitergabe von nutzerkennungen|wie teilen wir informationen mit dritten)\b/i,
  ],
  [
    "collection",
    /\b(?:(?:data|information) (?:do )?we collect|how we collect|information [a-z]+ collects|your apps, browsers|your activity|project inquiries|ihre kontaktaufnahme|aufruf der website|collection of (?:your )?personal (?:data|information)|datenerhebung|erhebung (?:von )?(?:personenbezogenen |personenbezogener )?daten|welche informationen erheben wir|(?:welche )?daten (?:erheben wir|wir erheben))\b/i,
  ],
  [
    "purpose",
    /how (?:do )?we use|what (?:do )?we do with (?:your )?(?:personal )?(?:data|information)\b|why [a-z]+ collects data|we use data to build better services|^(?:provide our services|maintain (?:&|and) improve our services|provide personalized services, including content and ads)$|privacy-friendly analytics|website delivery and security|zwecke? der (?:daten)?verarbeitung|wie verwenden wir (?:deine|ihre) informationen/i,
  ],
];

// Some policies title their sections by feature ("Your account", "Payments",
// "Werbe-Tracking") instead of by GDPR topic. When no heading names a
// descriptive topic, the section's own wording decides.
// \b is ASCII-only: "übermittelt" has no boundary before its "ü".
const wordPattern = (alternatives: string) =>
  new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:${alternatives})(?![\p{L}\p{N}])`,
    "giu",
  );
// In order of precedence on a tie: collection words are the most generic.
const contentTopics: [PolicyTopic, RegExp][] = [
  [
    "sharing",
    wordPattern(
      String.raw`sends?|sent to|shares?|shared|disclos(?:e|es|ed)|passe[sd] on|transmit(?:s|ted)?|receives?|third[- ]part(?:y|ies)|recipients?|(?:sub)?processors?|übermitt\p{L}*|weitergegeben|weitergabe|weiterleit\p{L}*|empfänger\p{L}*|erhält|erhalten|dritt\p{L}*|offengelegt|auftragsverarbeit\p{L}*`,
    ),
  ],
  [
    "purpose",
    wordPattern(
      String.raw`to (?:provide|send|show|improve|measure|prevent|deliver|personali[sz]e|match|grant|check|limit|explain|stop|keep|display|analy[sz]e)|in order to|so (?:that|we can)|purposes?|used? (?:it |them |this )?(?:for|to)|zwecke?n?|um\s[^.]{1,80}\szu|dient|dienen|ermöglich\p{L}*|verwende[nt]|nutzen wir`,
    ),
  ],
  [
    "retention",
    wordPattern(
      String.raw`\d+ (?:days?|weeks?|months?|years?|hours?)|expires?|kept for|retain\p{L}*|deleted?|deletion|\d+ (?:Tagen?|Wochen|Monaten?|Jahren?|Stunden)|gelöscht|löschen|löschung|speicherdauer|aufbewahr\p{L}*`,
    ),
  ],
  [
    "collection",
    wordPattern(
      String.raw`collects?|collected|records?|recorded|stores?|stored|logs|IP address|email address|browser information|erheb\p{L}*|erhoben|erfass\p{L}*|speicher[nt]|gespeichert|protokolliert|IP-Adressen?|E-Mail-Adressen?|personenbezogene[nr]? Daten`,
    ),
  ],
];
const descriptiveTopics = new Set<PolicyTopic>([
  "collection",
  "sharing",
  "purpose",
]);
// Introductions and tables of contents describe the document, not a practice.
const documentTitle =
  /\b(?:privacy (?:policy|notice|statement)|privacy at\b|datenschutz(?:erklärung|hinweise|information(?:en)?)|data protection with us|datenschutz bei uns|table of contents|inhaltsverzeichnis|on this page|contents)\b/i;

// Collection wording ("stores", "IP address") runs through every section.
const topicWeight: Partial<Record<PolicyTopic, number>> = { collection: 0.75 };

/**
 * Topics for sections titled by feature. Each takes its strongest topic, but
 * a descriptive topic that no section carries goes to the section where it
 * weighs most, so "Payments" (sent to the payment provider) reads as sharing
 * even when every section also mentions what is stored.
 */
function contentTopicsFor(sections: { title: string; text: string }[]) {
  const scores = sections.map(({ title, text }) =>
    contentTopics.map(([topic, pattern]) => {
      const count =
        (text.match(pattern)?.length ?? 0) +
        3 * (title.match(pattern)?.length ?? 0);
      return count >= 2 ? count * (topicWeight[topic] ?? 1) : 0;
    }),
  );
  const assigned = scores.map((row) => {
    const best = Math.max(...row);
    return best ? row.indexOf(best) : -1;
  });
  for (const [topicIndex, [topic]] of contentTopics.entries()) {
    if (!descriptiveTopics.has(topic) || assigned.includes(topicIndex))
      continue;
    let pick = -1;
    let share = 0;
    for (const [index, row] of scores.entries()) {
      const current = assigned[index]!;
      // Never take the only section of another topic.
      if (
        !row[topicIndex] ||
        (current !== -1 &&
          assigned.filter((other) => other === current).length < 2)
      )
        continue;
      const weight = row[topicIndex]! / row.reduce((sum, value) => sum + value);
      if (weight > share) {
        share = weight;
        pick = index;
      }
    }
    if (pick !== -1) assigned[pick] = topicIndex;
  }
  return assigned.map((index) => contentTopics[index]?.[0]);
}

export function isAppOnlyPolicy($: CheerioAPI) {
  const content = $("main").first().length ? $("main").first() : $("body");
  const [title = "", subtitle = ""] = content
    .find("h1, h2, h3")
    .slice(0, 2)
    .map((_, element) => $(element).text().replace(/\s+/g, " ").trim())
    .get();
  const policyTitle = /privacy (?:policy|notice)|datenschutzerklärung/i;
  const siteScope = /\b(?:website|webseite|websites|webseiten|webangebot)\b/i;
  return (
    !siteScope.test(`${title} ${subtitle}`) &&
    policyTitle.test(title) &&
    (/\bapp\s*[-–:]?\s*(?:privacy (?:policy|notice)|datenschutzerklärung)$/i.test(
      title,
    ) ||
      /^[\p{L}\p{N}][\p{L}\p{N} .&-]{0,60}[ -]app$/iu.test(subtitle))
  );
}

const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

function sectionExcerpt(blocks: string[], limit: number) {
  let excerpt = "";
  for (const block of blocks) {
    const text = block.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const prefix = excerpt ? excerpt + " " : "";
    if (prefix.length + text.length <= limit) {
      excerpt = prefix + text;
      continue;
    }
    let end = 0;
    for (const { segment, index } of sentences.segment(text)) {
      if (prefix.length + index + segment.trimEnd().length > limit) break;
      end = index + segment.length;
    }
    if (end) excerpt = prefix + text.slice(0, end).trimEnd();
    break;
  }
  return excerpt;
}

/** "3.1.9 Kategorien von Empfängern" → "3.1.9". */
function sectionNumber(title: string) {
  return /^(\d{1,2}(?:\.\d{1,2})*)\.?\s/.exec(title)?.[1];
}

export function extractPolicySections($: CheerioAPI, documentUrl?: URL) {
  const emphasisHeading = "p:has(> :is(b, strong):only-child)";
  // A numbered title in bold that opens a paragraph and ends with a line
  // break, the body following in the same paragraph:
  // <p><strong>12. Dauer der Speicherung<br></strong>Die Dauer …</p>
  const leadHeading = "p:has(> :is(b, strong):first-child)";
  const accessibleHeading = '[role="heading"][aria-level="2"]';
  // An accordion toggle titles the panel that follows it:
  // <button @click="isOpen = !isOpen">5. Vertragsbeziehungen</button><div x-show="isOpen">…</div>
  const toggle = "button, summary";
  const headingSelector = `h1, h2, h3, h4, h5, h6, ${emphasisHeading}, ${leadHeading}, ${accessibleHeading}, ${toggle}`;
  const isToggle = (element: Parameters<CheerioAPI>[0]) => {
    const control = $(element);
    if (!control.is(toggle) || control.closest("form, nav").length)
      return false;
    if (control.is("summary")) return control.parent().is("details");
    const panel = control.next();
    const controls = control.attr("aria-controls");
    return (
      (control.is("[aria-expanded], [aria-controls]") ||
        Object.keys(control.attr() ?? {}).some((name) =>
          /^(?:@click|x-on:click|v-on:click|data-toggle|data-bs-toggle)$/i.test(
            name,
          ),
        )) &&
      panel.length > 0 &&
      !panel.is("button") &&
      (panel.is(
        '[x-show], [v-show], [hidden], [aria-hidden], [role="region"]',
      ) ||
        (!!controls && panel.attr("id") === controls)) &&
      panel.text().replace(/\s+/g, " ").trim().length >= 40
    );
  };
  // Screen-reader words such as "Bereich … aufklappen" are not the title.
  const headingText = (element: Parameters<CheerioAPI>[0]) => {
    const heading = $(element);
    const visible = heading.is(toggle)
      ? heading
          .clone()
          .find(".sr-only, .visually-hidden, .screen-reader-text")
          .remove()
          .end()
      : heading;
    return visible.text().replace(/\s+/g, " ").trim();
  };
  const leadTitle = (element: Parameters<CheerioAPI>[0]) => {
    const paragraph = $(element);
    const first = paragraph.contents().first();
    const bold = paragraph.children().first();
    // Text before the bold part means it isn't a title.
    if (first[0] !== bold[0]) return undefined;
    const title = bold.text().replace(/\s+/g, " ").trim();
    const broken = bold.find("br").length > 0 || bold.next().is("br");
    return broken &&
      /^\d{1,2}(?:\.\d{1,2})*\.?\s/.test(title) &&
      title.length <= 200
      ? title
      : undefined;
  };
  const content = $("main").first().length
    ? $("main").first()
    : $("body").first();
  // Line breaks separate words: "Summary<br>OTTO" is "Summary OTTO".
  content.find("br").before(" ");
  const sections: {
    title: string;
    excerpt: string;
    topic: PolicyTopic;
    providerHosts?: string[];
    providerPolicyUrls?: string[];
    providerContexts?: Record<string, string>;
    advertisingLists?: AdvertisingList[];
    directories?: DirectoryLink[];
  }[] = [];
  const headings = content
    .find(headingSelector)
    .toArray()
    .filter((element) => {
      const heading = $(element);
      if (heading.is("h1, h2, h3, h4, h5, h6") || heading.is(accessibleHeading))
        return true;
      if (heading.is(toggle)) {
        const title = headingText(element);
        return isToggle(element) && title.length >= 3 && title.length <= 200;
      }
      const title = heading.text().replace(/\s+/g, " ").trim();
      if (
        heading.is(emphasisHeading) &&
        title.length <= 200 &&
        title === heading.children().text().replace(/\s+/g, " ").trim()
      )
        return true;
      return leadTitle(element) !== undefined;
    });
  const anchors = headings.map((element) => {
    const heading = $(element);
    const wrapper = heading.parent();
    return heading.is(accessibleHeading) && wrapper.children().length === 1
      ? wrapper[0]
      : element;
  });
  const boundaries = new Set(anchors);
  const sectionAt = (index: number) => {
    const element = headings[index]!;
    const heading = $(element);
    const lead = leadTitle(element);
    const title = lead ?? headingText(element);
    const following = $(anchors[index]).nextAll().toArray();
    // "3.1.9 Recipients" owns 3.1.9.1, 3.1.9.2 …: a numbered section runs
    // on through its own subsections.
    const number = sectionNumber(title);
    const end = following.findIndex((node) => {
      if (node.name === "h1") return true;
      if (!boundaries.has(node)) return false;
      // Disclosure toggles beneath a heading belong to its section.
      if ($(node).is(toggle) && !heading.is(toggle)) return false;
      const next = sectionNumber(leadTitle(node) ?? headingText(node));
      return !number || !next?.startsWith(number + ".");
    });
    const siblings = $(end === -1 ? following : following.slice(0, end));
    // The lead paragraph's own text after its title opens the section.
    const opening = lead
      ? heading.text().replace(/\s+/g, " ").trim().slice(lead.length).trim()
      : "";
    return {
      title,
      siblings,
      blocks: [
        opening,
        ...siblings.toArray().map((sibling) => $(sibling).text()),
      ],
    };
  };
  const unmatched: number[] = [];
  const addSection = (index: number, topic?: PolicyTopic) => {
    const { title, siblings, blocks } = sectionAt(index);
    // Topic words decide, not the section number.
    const words = title.replace(/^\d{1,2}(?:\.\d{1,2})*\.?\s+/, "");
    const matched =
      topic ?? policyHeadings.find(([, pattern]) => pattern.test(words))?.[0];
    if (!matched) {
      const element = $(headings[index]!);
      if (
        !element.is(`h1, ${emphasisHeading}, ${leadHeading}`) &&
        !documentTitle.test(words)
      )
        unmatched.push(index);
      return;
    }
    const excerpt = sectionExcerpt(blocks, matched === "purpose" ? 1600 : 800);
    if (!excerpt) return;
    const providers = new Set<string>();
    const policyUrls = new Set<string>();
    const providerContexts: Record<string, string> = {};
    if (documentUrl && (matched === "sharing" || matched === "purpose")) {
      for (const anchor of siblings.find("a[href]").toArray()) {
        if (!/privacy policy|datenschutz/i.test($(anchor).text())) continue;
        const target = URL.parse($(anchor).attr("href") ?? "", documentUrl);
        if (
          target?.protocol === "https:" &&
          !target.port &&
          !target.username &&
          !target.password &&
          target.origin !== documentUrl.origin &&
          domain.safeParse(target.hostname).success
        ) {
          const context = $(anchor)
            .closest("p,li,dd")
            .text()
            .replace(/\s+/g, " ")
            .trim();
          if (
            !context ||
            !excerpt.includes(context) ||
            !supportsDeclaredHost(target.hostname, context) ||
            !supportsDeclaredHost(target.hostname, excerpt) ||
            (!plausibleVendorHost(target.hostname) &&
              (mentionsSelfHosting(context) || matched !== "sharing"))
          )
            continue;
          providers.add(target.hostname);
          if (policyUrls.size < 5 && !target.search) {
            target.hash = "";
            if (target.pathname.length <= 240) {
              policyUrls.add(target.href);
              providerContexts[target.href] = title + " " + context;
            }
          }
          if (providers.size === 5) break;
        }
      }
    }
    const referrals =
      documentUrl && (matched === "sharing" || matched === "purpose")
        ? advertisingReferrals($, siblings, title, documentUrl)
        : undefined;
    sections.push({
      title: title.slice(0, 140),
      excerpt,
      topic: matched,
      ...(referrals?.lists.length && { advertisingLists: referrals.lists }),
      ...(referrals?.directories.length && {
        directories: referrals.directories,
      }),
      ...(providers.size ? { providerHosts: [...providers] } : {}),
      ...(policyUrls.size
        ? { providerPolicyUrls: [...policyUrls], providerContexts }
        : {}),
    });
  };
  for (const index of headings.keys()) {
    if (sections.length === 16) break;
    addSection(index);
  }
  if (!sections.some(({ topic }) => descriptiveTopics.has(topic))) {
    const candidates = unmatched.map((index) => {
      const { title, blocks } = sectionAt(index);
      return {
        index,
        title: title.replace(/^\d{1,2}(?:\.\d{1,2})*\.?\s+/, ""),
        text: blocks.join(" ").replace(/\s+/g, " ").slice(0, 4000),
      };
    });
    const topics = contentTopicsFor(candidates);
    for (const [position, { index }] of candidates.entries()) {
      if (sections.length === 16) break;
      const topic = topics[position];
      if (topic) addSection(index, topic);
    }
  }
  return sections;
}

export function summarizeResponseCookies(headers: readonly string[]) {
  let secure = 0;
  let httpOnly = 0;
  let sameSite = 0;
  for (const header of headers) {
    const attributes = header
      .split(";")
      .slice(1)
      .map((value) => value.trim());
    if (attributes.some((value) => /^secure$/i.test(value))) secure++;
    if (attributes.some((value) => /^httponly$/i.test(value))) httpOnly++;
    if (
      attributes.some((value) =>
        /^samesite\s*=\s*(strict|lax|none)$/i.test(value),
      )
    )
      sameSite++;
  }
  return {
    type: "response_cookie_attributes" as const,
    count: headers.length,
    secure,
    httpOnly,
    sameSite,
  };
}

export function externalResourceHosts($: CheerioAPI, homepage: URL) {
  const hosts = new Set<string>();
  for (const element of $("script[src], iframe[src]").toArray()) {
    const source = $(element).attr("src")?.trim();
    if (!source || !/^(https?:)?\/\//i.test(source)) continue;
    const reference = URL.parse(source, homepage);
    if (
      reference &&
      !reference.username &&
      !reference.password &&
      reference.hostname !== homepage.hostname &&
      domain.safeParse(reference.hostname).success
    ) {
      hosts.add(reference.hostname);
      if (hosts.size === outsideDomainLimit) break;
    }
  }
  return [...hosts];
}
export function rejectControlLabel($: CheerioAPI) {
  for (const element of $(
    "button, [role=button], input[type=button]",
  ).toArray()) {
    const control = $(element);
    if (
      control.closest('[hidden], [inert], [aria-hidden="true"], template')
        .length ||
      control.is('[disabled], [aria-disabled="true"]')
    )
      continue;
    const label = (
      control.attr("aria-label") ??
      control.attr("value") ??
      control.text()
    )
      .replace(/\s+/g, " ")
      .trim();
    if (
      /^((reject|decline) (all|optional) cookies|nur notwendige cookies|alle cookies ablehnen)$/i.test(
        label,
      )
    )
      return label;
    if (
      /^((reject|decline) (all|optional)|alle ablehnen)$/i.test(label) &&
      /cookie|consent|einwilligung/i.test(
        control.closest('dialog, [role="dialog"], [role="alertdialog"]').text(),
      )
    )
      return label;
  }
}
