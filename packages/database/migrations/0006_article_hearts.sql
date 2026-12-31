BEGIN;
-- Hearts readers gave an article: a plain total, nothing about who gave them.
CREATE TABLE article_hearts (
  article text PRIMARY KEY,
  hearts integer NOT NULL DEFAULT 0 CHECK (hearts >= 0)
);
-- Articles the newsletter has told its readers about, so none goes out twice.
-- The readers themselves are kept in useSend, not here.
CREATE TABLE announced_articles (
  article text PRIMARY KEY,
  announced_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
