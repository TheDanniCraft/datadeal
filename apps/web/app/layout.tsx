import { headers } from "next/headers";
import { AudienceMeasurement } from "./audience-measurement";
import { umamiConfig } from "../lib/umami";
import {
  adsenseClient,
  adsenseEnabled,
  adsenseScriptId,
  adsenseScriptUrl,
} from "../lib/ads/adsense";
import { PrivacySettingsLink } from "../lib/ads/privacy-settings";
import { auth } from "../lib/auth";
import { database } from "../lib/reports";
import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import Script from "next/script";
import { ColorScheme } from "./color-scheme";
import { brand } from "@datadeal/config";
import { linkVariants } from "@heroui/styles";
import { Separator } from "@heroui/react/separator";
import { SiteNavigation } from "./site-navigation";
import { ServiceStatus, ServiceStatusLink } from "./service-status";
import { unknownServiceStatus } from "../lib/service-status";
import { Suspense } from "react";
import { ScanToastProvider } from "./report/[domain]/request-scan";
import "./globals.css";

// HeroUI's link style, muted for the footer.
const footerLink = linkVariants().base({
  className: "text-sm font-normal text-muted",
});

const footerColumns = [
  [
    "Explore",
    [
      ["/reports", "Reports"],
      ["/insights", "Insights"],
      ["/articles", "Articles"],
      ["/cookies", "Cookie database"],
      ["/data-flow", "Data flow"],
      ["/learn", "How to read a report"],
      ["/methodology", "Methodology"],
    ],
  ],
  [
    "Product",
    [
      ["/pricing", "Pricing"],
      ["/developers", "API docs"],
      ["/account", "Account"],
      ["/about", "About"],
    ],
  ],
  [
    "Legal",
    [
      ["/privacy", "Privacy"],
      ["/privacy#cookies", "Cookies"],
      ["/advertising-disclosure", "Advertising disclosure"],
      ["/terms", "Terms"],
      ["/imprint", "Imprint"],
    ],
  ],
] as const;

/** The "D" mark next to the name, in the header and the footer. */
function BrandMark() {
  return (
    <span
      className="grid size-8 place-items-center rounded-xl bg-accent font-extrabold text-accent-foreground"
      aria-hidden="true"
    >
      D
    </span>
  );
}

const inter = localFont({
  // Inter.ttf without the scripts this site never writes, as WOFF2.
  src: "./fonts/Inter.woff2",
  weight: "100 900",
  variable: "--font-ui",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: brand.name, template: "%s · DataDeal" },
  description: brand.tagline,
  other: { "google-adsense-account": adsenseClient },
};

export default async function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders = await headers();
  // Global Privacy Control / Do Not Track opt out of audience measurement.
  const measurement =
    requestHeaders.get("sec-gpc") === "1" || requestHeaders.get("dnt") === "1"
      ? undefined
      : umamiConfig();
  // Pro is ad-free: no AdSense tag, so no ads and no Google consent message.
  const session = adsenseEnabled()
    ? await auth?.api.getSession({ headers: requestHeaders })
    : undefined;
  const ads =
    adsenseEnabled() &&
    !(session && database && (await database.hasPro(session.user.id)));
  return (
    <html
      lang="en"
      className={inter.variable}
      data-theme="mouve-light"
      data-ads={ads ? "adsense" : undefined}
      suppressHydrationWarning
    >
      <head>
        {/* Sets the theme before the first paint, also on pages rendered in the browser. */}
        <Script id="color-scheme" strategy="beforeInteractive">
          {
            "var dataDealColorScheme=window.matchMedia('(prefers-color-scheme: dark)');function dataDealTheme(){document.documentElement.dataset.theme=dataDealColorScheme.matches?'mouve-dark':'mouve-light'}dataDealTheme();dataDealColorScheme.addEventListener('change',dataDealTheme);"
          }
        </Script>
      </head>
      <body className="m-0 bg-background font-[family-name:var(--font-ui)] text-base leading-[1.55] text-foreground">
        <ColorScheme />
        {measurement && <AudienceMeasurement {...measurement} />}
        <a
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3"
          href="#main"
        >
          Skip to content
        </a>
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex min-h-18 max-w-[68.5rem] items-center justify-between gap-3 px-5">
            <Link
              className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight"
              href="/"
            >
              <BrandMark />
              {brand.name}
            </Link>
            <SiteNavigation />
          </div>
        </header>
        <main id="main" className="mx-auto min-h-[69vh] max-w-[68.5rem] px-5">
          {children}
        </main>
        <footer className="mt-16 border-t border-border bg-surface">
          <div className="mx-auto grid max-w-[68.5rem] grid-cols-2 gap-10 px-5 py-12 md:grid-cols-[1.5fr_repeat(3,1fr)]">
            <div className="col-span-2 grid content-start gap-3 md:col-span-1">
              <Link
                href="/"
                className="inline-flex w-fit items-center gap-2.5 text-lg font-bold tracking-tight"
              >
                <BrandMark />
                {brand.name}
              </Link>
              <p className="max-w-64 text-sm text-muted">{brand.tagline}</p>
              <Suspense
                fallback={<ServiceStatusLink status={unknownServiceStatus} />}
              >
                <ServiceStatus />
              </Suspense>
            </div>
            {footerColumns.map(([title, links]) => (
              <nav
                key={title}
                aria-label={title}
                className="grid content-start gap-3"
              >
                <h2 className="text-sm font-semibold">{title}</h2>
                <ul className="grid list-none gap-2 p-0">
                  {links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className={footerLink}>
                        {label}
                      </Link>
                    </li>
                  ))}
                  {title === "Legal" && (
                    <li>
                      <PrivacySettingsLink
                        hideWithoutAds
                        className={footerLink}
                      />
                    </li>
                  )}
                </ul>
              </nav>
            ))}
          </div>
          <div className="mx-auto max-w-[68.5rem] px-5">
            <Separator />
            <p className="py-6 text-xs text-muted">
              © {new Date().getFullYear()} {brand.name}
            </p>
          </div>
        </footer>
        <ScanToastProvider />
        {ads && (
          // After hydration: the tag inserts its own scripts into <head>.
          <Script
            id={adsenseScriptId}
            src={adsenseScriptUrl}
            strategy="afterInteractive"
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  );
}
