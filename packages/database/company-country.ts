import type { ScanReport } from "@datadeal/contracts";

/**
 * Every current ISO 3166-1 alpha-2 code the runtime can name. Old codes
 * (DD for East Germany, SU, YU, UK) still have names ("Germany"), so a code
 * counts only when it is its own current code.
 */
const codes = (() => {
  const english = new Intl.DisplayNames(["en"], { type: "region" });
  const found: string[] = [];
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = english.of(code);
      // Unknown codes come back unchanged; "EU"-style groups aren't countries.
      if (
        name &&
        name !== code &&
        !/union|world|unknown/i.test(name) &&
        new Intl.Locale("und-" + code).maximize().region === code
      )
        found.push(code);
    }
  return found;
})();

/**
 * Names that are also common words, places elsewhere or people's names: a
 * match on these says little about an address.
 */
const ambiguous = new Set([
  "georgia",
  "jersey",
  "chad",
  "jordan",
  "niger",
  "guinea",
  "dominica",
  "mali",
  "turkey",
  "china",
  "chile",
  "cuba",
  "peru",
  "togo",
  "oman",
  // Also first names in German imprints' staff lists ("Malte" is French
  // for Malta).
  "malte",
  "kenia",
  // French for Dominica, and a first name.
  "dominique",
]);

/** Country names in the languages imprints are usually written in. */
const names = (() => {
  const map = new Map<string, string>();
  for (const language of ["en", "de", "fr", "es", "it", "nl"]) {
    const display = new Intl.DisplayNames([language], { type: "region" });
    for (const code of codes) {
      const name = display.of(code)?.toLowerCase();
      if (name && name.length > 3 && !ambiguous.has(name) && !map.has(name))
        map.set(name, code);
    }
  }
  for (const [alias, code] of [
    ["usa", "US"],
    ["u.s.a.", "US"],
    ["united states of america", "US"],
    ["great britain", "GB"],
    ["england", "GB"],
    ["scotland", "GB"],
    ["deutschland", "DE"],
    ["bundesrepublik deutschland", "DE"],
    ["the netherlands", "NL"],
    ["holland", "NL"],
  ] as const)
    map.set(alias, code);
  return map;
})();

const namePattern = new RegExp(
  "(?<![\\p{L}])(" +
    [...names.keys()]
      .sort((a, b) => b.length - a.length)
      .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|") +
    ")(?![\\p{L}])",
  "giu",
);
// A postal code and a city: "22179 Hamburg", "CA 95014", "Dublin 2".
const addressLine =
  /(?:\b\d{4,5}\s+\p{Lu}\p{L}+|\b[A-Z]{2}\s+\d{5}\b|\bDublin\s+\d{1,2}\b)/gu;
// "USt-IdNr.: DE 123…", "VAT ID: IE6388047V", "TVA : FR…"
const vatPattern =
  /\b(?:ust\.?-?id(?:-?nr)?\.?|umsatzsteuer-?identifikationsnummer|vat(?:\s+(?:id|no\.?|number|reg(?:istration)?(?:\s+no\.?)?))?|tva|iva|btw)\s*[:.]?\s*([a-z]{2})\s?\d/i;
// "D-22179 Hamburg", "A-1010 Wien", "CH-8000 Zürich"
const postalPattern = /\b(D|A|CH|F|I|NL|B|L)-\d{4,5}\s+\p{Lu}/u;
const postalCountry = {
  D: "DE",
  A: "AT",
  CH: "CH",
  F: "FR",
  I: "IT",
  NL: "NL",
  B: "BE",
  L: "LU",
} as const;

const imprintUrl =
  /(impressum|imprint|legal-?notice|mentions-?legales|aviso-?legal|colofon|contact|kontakt|about)/i;

export type CompanyCountry = {
  country: string;
  source: "imprint" | "policy";
  evidenceId: string;
  /** How the country was read: a VAT number, an address, or a postal code. */
  by: "vat" | "address" | "postal";
};

/** The country in one passage of contact text, strongest signal first. */
export function countryInText(
  text: string,
): Pick<CompanyCountry, "country" | "by"> | null {
  const vat = vatPattern.exec(text)?.[1]?.toUpperCase();
  // Greek VAT numbers start with EL, not GR.
  if (vat && (codes.includes(vat) || vat === "EL"))
    return { country: vat === "EL" ? "GR" : vat, by: "vat" };
  // A country right after an address line ("22179 Hamburg, Deutschland")
  // beats one mentioned elsewhere; otherwise the most mentioned one wins.
  const mentions = [...text.matchAll(namePattern)].flatMap((match) => {
    const code = names.get(match[1].toLowerCase());
    return code ? [{ code, at: match.index }] : [];
  });
  const addressEnds = [...text.matchAll(addressLine)].map(
    (match) => match.index + match[0].length,
  );
  const nearAddress = mentions.find(({ at }) =>
    addressEnds.some((end) => at >= end && at - end <= 40),
  );
  if (nearAddress) return { country: nearAddress.code, by: "address" };
  if (mentions.length) {
    const counts = new Map<string, number>();
    for (const { code } of mentions)
      counts.set(code, (counts.get(code) ?? 0) + 1);
    const [code] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return { country: code, by: "address" };
  }
  const postal = postalPattern.exec(text)?.[1] as
    keyof typeof postalCountry | undefined;
  if (postal) return { country: postalCountry[postal], by: "postal" };
  return null;
}

/**
 * Where the company behind a site is based, read from its imprint or the
 * contact section of its privacy policy. Null when neither names a country.
 */
export function companyCountry(report: ScanReport): CompanyCountry | null {
  const passages: {
    id: string;
    text: string;
    source: CompanyCountry["source"];
  }[] = [];
  for (const source of report.evidence) {
    if (!source.excerpt) continue;
    const observation = source.observation;
    if (
      observation?.type === "policy_section" &&
      observation.topic === "contact"
    )
      passages.push({ id: source.id, text: source.excerpt, source: "policy" });
    else if (
      source.kind === "declared_first_party" &&
      !observation &&
      source.url &&
      imprintUrl.test(new URL(source.url).pathname)
    )
      passages.push({ id: source.id, text: source.excerpt, source: "imprint" });
  }
  // The imprint is the legal statement of who runs the site: it wins.
  passages.sort(
    (a, b) => Number(b.source === "imprint") - Number(a.source === "imprint"),
  );
  for (const passage of passages) {
    const found = countryInText(passage.text);
    if (found)
      return { ...found, source: passage.source, evidenceId: passage.id };
  }
  return null;
}
