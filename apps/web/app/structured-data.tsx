import { appOrigin, brand } from "@datadeal/config";

/** Facts about a page for search engines, in schema.org's words. */
export function StructuredData({
  data,
}: {
  data: Record<string, unknown> | Record<string, unknown>[];
}) {
  const content = Array.isArray(data)
    ? { "@context": "https://schema.org", "@graph": data }
    : { "@context": "https://schema.org", ...data };
  return (
    <script
      type="application/ld+json"
      // Escaped, so that no text in it can close the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(content).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Who publishes DataDeal. The same ID on every page, so they mean one thing. */
export const publisher = () => ({
  "@type": "Organization",
  "@id": `${appOrigin()}/#organization`,
  name: brand.name,
  url: appOrigin(),
  logo: `${appOrigin()}/icon.png`,
  sameAs: ["https://github.com/TheDanniCraft/datadeal"],
});

/** The way to a page from the home page; the last step is the page itself. */
export const breadcrumbs = (...steps: [name: string, path: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [[brand.name, ""] as const, ...steps].map(
    ([name, path], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: appOrigin() + path,
    }),
  ),
});
