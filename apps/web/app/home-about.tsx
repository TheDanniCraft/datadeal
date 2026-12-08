import Link from "next/link";
import { cardVariants } from "@heroui/styles";
import { sectionHeading } from "./page-header";
import { link, textLink } from "../lib/link-style";
import { HomeFaq } from "./home-faq";

const shows = [
  [
    "What the policy says",
    "We read the site’s privacy policy and pull out what it says it collects, why, and who it shares it with. Every statement links to the exact passage, so you can check it yourself.",
  ],
  [
    "What the browser saw",
    "We visit the site in a fresh browser and record every cookie, stored value and outside connection: before you choose anything, after you reject and after you accept all cookies.",
  ],
  [
    "One score for both",
    "Each item costs points depending on who receives it and why. A login cookie costs nothing; an advertising ID sent to a data broker costs a lot. The same rules apply to every site.",
  ],
] as const;

const steps = [
  [
    "Open the homepage like a new visitor.",
    "No account, no history, no extensions, from a server in the EU.",
  ],
  [
    "Try every cookie choice.",
    "We record what happens before you decide, after “Reject all” and after “Accept all”. If a site offers no choice, we rate what every visitor gets.",
  ],
  [
    "Follow the data.",
    "For each connection we work out which company is behind it, what it is used for, and whether that company and its servers are inside the EU.",
  ],
  [
    "Read the privacy policy.",
    "We compare what the site says with what we saw, and cite the passages.",
  ],
  [
    "Publish the evidence.",
    "The report keeps the scan date, the observations and the sources, so a score never stands without proof.",
  ],
] as const;

/** What DataDeal does, how and why, for visitors new to it. */
export function HomeAbout() {
  return (
    <div className="mb-16 grid gap-16">
      <section aria-labelledby="shows" className="grid gap-6">
        <h2 className={sectionHeading} id="shows">
          What a report shows you
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {shows.map(([title, text]) => (
            <div
              className={cardVariants().base({
                className: "content-start gap-2 p-6",
              })}
              key={title}
            >
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
        <Link className={`${link} text-sm`} href="/methodology">
          How the score works
        </Link>
      </section>

      <section aria-labelledby="scan" className="grid gap-6">
        <h2 className={sectionHeading} id="scan">
          How a scan works
        </h2>
        <ol className="grid max-w-prose gap-5">
          {steps.map(([title, text], index) => (
            <li className="grid grid-cols-[2rem_1fr] gap-3" key={title}>
              <span className="text-lg font-semibold text-accent tabular-nums">
                {index + 1}
              </span>
              <p className="leading-relaxed">
                <strong className="font-semibold">{title}</strong>{" "}
                <span className="text-muted">{text}</span>
              </p>
            </li>
          ))}
        </ol>
        <Link className={`${link} text-sm`} href="/learn">
          How to read the findings
        </Link>
      </section>

      <section aria-labelledby="why" className="grid max-w-prose gap-4">
        <h2 className={sectionHeading} id="why">
          Why DataDeal exists
        </h2>
        <p className="leading-relaxed">
          Most people agree to cookie banners and privacy policies they never
          read, and nobody can tell what a site really does just by looking at
          it. DataDeal does that check once, in public, so anyone can look it up
          before signing up.
        </p>
        <p className="leading-relaxed">
          DataDeal is built and run by one independent developer in Germany, and{" "}
          <a
            className={textLink}
            href="https://github.com/TheDanniCraft/datadeal"
            rel="noopener noreferrer"
            target="_blank"
          >
            its code is public
          </a>
          . Sites can’t pay for a rating, and neither ads nor Pro change a
          score: ads on free reports help pay for the scans, and Pro removes
          them.{" "}
          <Link className={textLink} href="/advertising-disclosure">
            Advertising disclosure
          </Link>
        </p>
      </section>

      <section aria-labelledby="questions" className="grid max-w-3xl gap-6">
        <h2 className={sectionHeading} id="questions">
          Questions
        </h2>
        <HomeFaq />
      </section>
    </div>
  );
}
