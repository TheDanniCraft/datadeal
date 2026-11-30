import { operator } from "@datadeal/config";

/** Provider information under German law (§ 5 DDG, § 18 Abs. 2 MStV). */
export function ImprintPage() {
  const phone = "tel:" + operator.phone.replace(/[^+\d]/g, "");
  return (
    <article className="mx-auto max-w-3xl space-y-9 py-10 md:py-16">
      <header className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
          Imprint
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          Legal provider information for DataDeal.
        </p>
      </header>
      <div className="max-w-prose space-y-10 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-3">
        <section aria-labelledby="provider">
          <h2 id="provider">Provider information pursuant to § 5 DDG</h2>
          <p>
            {operator.name}
            <br />
            {operator.street}
            <br />
            {operator.postalCode} {operator.city}
            <br />
            {operator.country}
          </p>
        </section>
        <section aria-labelledby="imprint-contact">
          <h2 id="imprint-contact">Contact</h2>
          <p>
            Email:{" "}
            <a
              className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current"
              href={"mailto:" + operator.email}
            >
              {operator.email}
            </a>
            <br />
            Phone:{" "}
            <a
              className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current"
              href={phone}
            >
              {operator.phone}
            </a>
          </p>
        </section>
        <section aria-labelledby="vat">
          <h2 id="vat">VAT identification number</h2>
          <p>
            VAT identification number pursuant to § 27a of the German VAT Act
            (UStG): {operator.vatId}
          </p>
        </section>
        <section aria-labelledby="responsible">
          <h2 id="responsible">Responsible for content</h2>
          <p>
            Responsible for content pursuant to § 18 Abs. 2 MStV:{" "}
            {operator.contentResponsible}, address as stated above.
          </p>
        </section>
        <section aria-labelledby="disputes">
          <h2 id="disputes">Consumer dispute resolution</h2>
          <p>
            We are neither willing nor obliged to participate in dispute
            resolution proceedings before a consumer arbitration board.
          </p>
        </section>
        <section aria-labelledby="liability-content">
          <h2 id="liability-content">Liability for content</h2>
          <p>
            As a service provider, we are responsible for our own content on
            these pages under general law. We are not obliged to monitor
            transmitted or stored third-party information or to investigate
            circumstances that indicate unlawful activity. Obligations to remove
            or block information under general law remain unaffected.
          </p>
          <p>
            Reports describe what DataDeal observed on public websites and what
            their policies say at the time of a scan. They are informational
            research, not legal advice.
          </p>
        </section>
        <section aria-labelledby="liability-links">
          <h2 id="liability-links">Liability for links</h2>
          <p>
            DataDeal links to external websites whose content we do not control.
            Their providers are responsible for that content. If we become aware
            of a legal infringement, we will remove the link.
          </p>
        </section>
        <section aria-labelledby="copyright">
          <h2 id="copyright">Copyright</h2>
          <p>
            Content and works created for DataDeal are protected by copyright.
            Reproduction, editing, distribution or other use beyond the limits
            of copyright law requires the rights holder’s permission. Quoted
            policy excerpts and third-party content remain subject to their
            owners’ rights.
          </p>
        </section>
      </div>
    </article>
  );
}
