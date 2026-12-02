import { scanWindowCheckScripts as scripts } from "@datadeal/contracts/browser-scan";

// The page work mode opens in its scan window before measuring anything. It
// preloads typical consent-manager and tracker scripts without running them;
// the extension watches whether each one loads.

const origins = [...new Set(scripts.map((url) => new URL(url).origin))];

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>DataDeal work mode check</title>
${scripts.map((url) => `<link rel="preload" as="script" href="${url.replaceAll("&", "&amp;")}">`).join("\n")}
</head>
<body>
<p>DataDeal is checking that its scan window sees websites as they are. This tab closes by itself.</p>
</body>
</html>
`;

export function GET() {
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      // Preloads only: nothing on this page runs.
      "Content-Security-Policy": `default-src 'none'; script-src ${origins.join(" ")}; frame-ancestors 'none'`,
    },
  });
}
