import type { MetadataRoute } from "next";
import { appOrigin } from "@datadeal/config";

/** Crawl everything public; accounts, admin and the API are not pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/account", "/admin", "/api/"],
    },
    sitemap: `${appOrigin()}/sitemap.xml`,
  };
}
