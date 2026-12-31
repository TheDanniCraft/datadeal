export async function register() {
  // Next also builds this file for the edge runtime, and only leaves the import
  // out there when it sits inside this condition.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NODE_ENV !== "production") return;
    const { watchForNewArticles } = await import("./lib/announce-articles");
    watchForNewArticles();
  }
}
