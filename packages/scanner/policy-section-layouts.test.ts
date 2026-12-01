import { expect, it } from "vitest";
import { load } from "cheerio";
import { extractPolicySections } from "./observations";

const url = new URL("https://www.example.de/datenschutz");

// Trimmed from spiegel.de/datenschutz-spiegel: Alpine.js accordions whose
// <button> titles the panel beside it, with screen-reader words around it.
const accordion = (title: string, body: string) => `
  <div x-data="{isOpen: true}">
    <button class="w-full" :class="{'bg-tertiary-base': isOpen}" @click="isOpen = !isOpen">
      <span>
        <span class="sr-only">Bereich</span>
        ${title}
        <span class="sr-only">aufklappen</span>
      </span>
      <span><span x-show="isOpen"></span></span>
    </button>
    <div :class="{'max-h-0': !isOpen}" x-show="isOpen" aria-hidden="false">
      <div class="RichText">${body}</div>
    </div>
    <div></div>
  </div>`;

const spiegel = `<html lang="de"><body><main><article>
  <header><h2>Datenschutzerklärung So gehen wir mit Ihren Daten um</h2></header>
  <p><a href="/how-we-deal-with-your-data">switch to english version</a></p>
  ${accordion(
    "Inhaltsverzeichnis",
    `<ol><li><a href="#verantwortlichestelle">Verantwortliche Stelle</a></li>
     <li><a href="#vertragsbeziehungen">Vertragsbeziehungen</a></li>
     <li><a href="#drittinhalte">Einbinden von Drittinhalten</a></li></ol>`,
  )}
  ${accordion(
    "Datenschutz bei uns: Transparent, fair und sicher",
    "<p>Vielen Dank für Ihren Besuch auf unserer Webseite! In dieser Datenschutzerklärung erfahren Sie, welche Informationen wir erfassen.</p>",
  )}
  ${accordion(
    "1. Verantwortliche Stelle und Gemeinsame Verantwortlichkeit innerhalb der SPIEGEL-Gruppe",
    "<p>Verantwortlich für die Verarbeitung ist die DER SPIEGEL GmbH &amp; Co. KG, Ericusspitze 1, 20457 Hamburg.</p>",
  )}
  ${accordion(
    "5. Vertragsbeziehungen",
    `<p><strong>A) Nutzerkonto</strong></p>
     <p>Wir verarbeiten Ihre E-Mail-Adresse und Ihr Passwort, um Ihnen ein Nutzerkonto bereitzustellen. Die Verarbeitung dient der Erfüllung des Nutzungsvertrags.</p>
     <p><strong>B) Abo</strong></p>
     <p>Für den Abschluss eines Abos verwenden wir Ihre Zahlungsdaten zum Zweck der Abrechnung, um den Vertrag durchzuführen.</p>`,
  )}
  ${accordion(
    "8. Einbinden von Drittinhalten",
    `<p>Wenn Sie eingebettete Inhalte von Drittanbietern aktivieren, wird Ihre IP-Adresse an den jeweiligen Anbieter übermittelt.</p>
     <p>Die Drittanbieter erhalten dabei auch Informationen über Ihren Browser. Eine Weitergabe an weitere Empfänger erfolgt nach deren Bestimmungen.</p>`,
  )}
  ${accordion(
    "10. Ihre Rechte",
    "<p>Sie haben das Recht auf Auskunft, Berichtigung und Löschung Ihrer Daten.</p>",
  )}
</article></main></body></html>`;

// Trimmed from datadeal.app/privacy: server-rendered Next.js sections titled
// by feature, with a table of contents in a <nav>.
const datadeal = `<html lang="en"><body><main id="main"><article>
  <header><h1>Privacy at DataDeal</h1><p>You can read a privacy report without an account. When you look up a website, DataDeal receives its domain.</p></header>
  <div><nav aria-label="Privacy topics"><p>On this page</p><ul>
    <li><a href="#reports">Reports and ads</a></li>
    <li><a href="#account">Your account</a></li>
    <li><a href="#contact">Controller and contact</a></li></ul></nav>
  <div>
    <section aria-labelledby="reports"><h2 id="reports">Reports and ads</h2>
      <p>If you don’t have Pro, free reports can show Google AdSense ads. Loading them connects your browser to Google, which receives technical information such as your IP address and may use cookies.</p>
      <p>Our self-hosted Umami service counts visits without cookies. Umami receives your IP address and browser information with each request.</p>
    </section>
    <section aria-labelledby="account"><h2 id="account">Your account</h2>
      <p>We use your email address to send a one-time sign-in link. A session cookie keeps you signed in. Session records include dates and may include your IP address.</p>
      <p>Your account stores the features you use, including saved sites and privacy preferences.</p>
    </section>
    <section aria-labelledby="contact"><h2 id="contact">Controller and contact</h2>
      <p>The controller responsible for DataDeal is Example Person, Example Street 1, 12345 Example Town, Germany.</p>
    </section>
  </div></div>
</article></main></body></html>`;

function sections(html: string) {
  // As the document reader does before extracting sections.
  const $ = load(html);
  $("script,style,nav,footer,header nav").remove();
  return extractPolicySections($, url).map(({ title, topic, excerpt }) => ({
    title,
    topic,
    excerpt,
  }));
}

it("reads accordion toggles as section titles without their screen-reader words", () => {
  const result = sections(spiegel);
  expect(result.map(({ title, topic }) => [topic, title])).toEqual([
    [
      "contact",
      "1. Verantwortliche Stelle und Gemeinsame Verantwortlichkeit innerhalb der SPIEGEL-Gruppe",
    ],
    ["rights", "10. Ihre Rechte"],
    ["purpose", "5. Vertragsbeziehungen"],
    ["sharing", "8. Einbinden von Drittinhalten"],
  ]);
  expect(result[3]!.excerpt).toMatch(
    /^Wenn Sie eingebettete Inhalte von Drittanbietern aktivieren/,
  );
});

it("classifies feature-titled policy sections by their wording", () => {
  expect(sections(datadeal)).toEqual([
    {
      title: "Controller and contact",
      topic: "contact",
      excerpt:
        "The controller responsible for DataDeal is Example Person, Example Street 1, 12345 Example Town, Germany.",
    },
    expect.objectContaining({ title: "Reports and ads", topic: "sharing" }),
    expect.objectContaining({ title: "Your account", topic: "collection" }),
  ]);
});

it("leaves unnamed sections out when headings already name what the policy collects", () => {
  expect(
    sections(`<main>
      <h2>Information we collect</h2><p>We collect your email address when you subscribe.</p>
      <h2>Security of information</h2><p>We store your data on servers that receive regular updates and we record access to stored records.</p>
    </main>`).map(({ title }) => title),
  ).toEqual(["Information we collect"]);
});

it("keeps disclosure toggles beneath a heading inside its section", () => {
  const [sharing] = sections(`<main>
    <h2>Sharing of information</h2>
    <p>We share data with these providers:</p>
    <button aria-expanded="true">Payment provider</button>
    <div hidden>The payment provider receives your billing address to process your order.</div>
    <h2>Your rights</h2><p>You can ask for a copy.</p>
  </main>`);
  expect(sharing).toMatchObject({
    topic: "sharing",
    excerpt:
      "We share data with these providers: Payment provider The payment provider receives your billing address to process your order.",
  });
});
