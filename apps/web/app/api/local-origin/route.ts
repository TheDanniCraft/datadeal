import { appOrigin } from "@datadeal/config";

export function GET(request: Request) {
  const origin = appOrigin();
  if (process.env.NODE_ENV !== "development" || !origin)
    return new Response(null, { status: 404 });
  const target = new URL(origin);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))
    return new Response(null, { status: 404 });
  target.pathname = request.headers.get("x-local-path") ?? "/";
  target.search = request.headers.get("x-local-query") ?? "";
  return new Response(null, {
    status: 307,
    headers: { Location: target.href, "Cache-Control": "no-store" },
  });
}
