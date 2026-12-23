import { appOrigin } from "@datadeal/config";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const origin = appOrigin();
  if (
    process.env.NODE_ENV !== "development" ||
    !origin ||
    request.method !== "GET" ||
    !request.headers.get("accept")?.includes("text/html")
  )
    return;

  const destination = new URL(origin);
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  if (!loopback.includes(destination.hostname)) return;
  const host = request.headers.get("host");
  const aliases = loopback.map((name) =>
    destination.port ? name + ":" + destination.port : name,
  );
  if (!host || !aliases.includes(host) || host === destination.host) return;

  // Next makes proxy redirects relative to its bind address. A route handler
  // preserves the absolute Location header when the browser used an alias. It
  // gets the address in headers: Next drops a query added by the rewrite.
  const route = request.nextUrl.clone();
  route.pathname = "/api/local-origin";
  route.search = "";
  const headers = new Headers(request.headers);
  headers.set("x-local-path", request.nextUrl.pathname);
  headers.set("x-local-query", request.nextUrl.search);
  return NextResponse.rewrite(route, { request: { headers } });
}

export const config = {
  matcher: "/((?!api(?:/|$)|_next(?:/|$)).*)",
};
