import { database } from "./database";
import { announceNewArticles, newsletterOpen } from "./newsletter";

const minute = 60_000;

/**
 * New articles come with a deployment, so every start of the server looks for
 * ones the newsletter hasn't mentioned. It waits a little, in case a broken
 * deployment is taken back, and tries again every hour.
 */
export function watchForNewArticles() {
  if (!database || !newsletterOpen()) return;
  const store = database;
  const announce = () =>
    announceNewArticles(store).then(
      (articles) => {
        if (articles)
          console.log(
            JSON.stringify({ event: "articles_announced", articles }),
          );
      },
      (error: unknown) =>
        console.error(
          JSON.stringify({
            event: "articles_announcement_failed",
            message: error instanceof Error ? error.message : "Unknown error",
          }),
        ),
    );
  setTimeout(() => {
    void announce();
    setInterval(() => void announce(), 60 * minute).unref();
  }, 10 * minute).unref();
}
