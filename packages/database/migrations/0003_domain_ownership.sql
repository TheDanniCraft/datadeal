BEGIN;
-- What each outside domain's TLS certificate and homepage redirect say about
-- who runs it, so the insights group a company's domains by public facts
-- (doubleclick.net's certificate also covers 2mdn.net) instead of by name.
CREATE TABLE domain_ownership (
  domain text PRIMARY KEY CHECK (length(domain) BETWEEN 1 AND 253),
  host text CHECK (host IS NULL OR length(host) <= 253),
  certificate_org text CHECK (certificate_org IS NULL OR length(certificate_org) <= 200),
  certificate_domains text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(certificate_domains) <= 30),
  certificate_domain_count integer NOT NULL DEFAULT 0
    CHECK (certificate_domain_count >= 0),
  redirect_domain text CHECK (redirect_domain IS NULL OR length(redirect_domain) <= 253),
  checked_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
