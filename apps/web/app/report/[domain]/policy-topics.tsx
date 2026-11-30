"use client";

import { useState } from "react";
import { Card, Chip, Link, Modal, buttonVariants } from "@heroui/react";
import type { PolicyTopic } from "@datadeal/contracts";
import { ReportIcon } from "./report-icon";

/** What the AI read in the policy, in plain words, with its quote. */
export type PolicyClaim = {
  topic: PolicyTopic;
  text: string;
  confidence: "low" | "moderate" | "high";
  quote: string;
};

const confidenceChip = {
  high: { color: "success", label: "High confidence" },
  moderate: { color: "warning", label: "Moderate confidence" },
  low: { color: "default", label: "Low confidence" },
} as const;

export type PolicyPassage = {
  id: string;
  topic: PolicyTopic;
  heading: string;
  excerpt: string;
  url?: string;
};

const topics: {
  topic: PolicyTopic;
  label: string;
  question: string;
  icon: Parameters<typeof ReportIcon>[0]["name"];
}[] = [
  {
    topic: "collection",
    label: "Data collected",
    question: "What does the site collect?",
    icon: "glance",
  },
  {
    topic: "purpose",
    label: "How it's used",
    question: "What is your data used for?",
    icon: "target",
  },
  {
    topic: "sharing",
    label: "Shared with",
    question: "Who else gets your data?",
    icon: "compare",
  },
  {
    topic: "legal_basis",
    label: "Legal basis",
    question: "On what grounds is it processed?",
    icon: "policy",
  },
  {
    topic: "retention",
    label: "Retention",
    question: "How long is it kept?",
    icon: "hourglass",
  },
  {
    topic: "transfers",
    label: "Outside the EU",
    question: "Does it leave the EU?",
    icon: "globe",
  },
  {
    topic: "rights",
    label: "Your rights",
    question: "What can you ask for?",
    icon: "lock",
  },
  {
    topic: "contact",
    label: "Who to contact",
    question: "Who do you ask to see or delete your data?",
    icon: "contact",
  },
];

/**
 * The email address to write to about your data: the data protection
 * officer's when the policy names one, otherwise the first address given.
 */
function emailIn(passages: PolicyPassage[]) {
  const officer = /datenschutzbeauftragte|data protection officer|\bdpo\b/i;
  const ordered = [
    ...passages.filter((p) => officer.test(p.heading)),
    ...passages.filter((p) => !officer.test(p.heading)),
  ];
  for (const { excerpt } of ordered) {
    // Pages often print the address again right after its link
    // ("dpo@site.comdpo@site.com"): the domain ends where that repeat begins.
    const found =
      /([\w.+-]+)@((?:[\w-]+\.)+[a-z]{2,6})(?=\1@|[^a-z0-9-]|$)/i.exec(excerpt);
    if (found) return found[1] + "@" + found[2];
  }
}

/**
 * The privacy policy at a glance: one tile per topic. A tile opens the
 * passages the scanner filed under it, quoted from the policy.
 */
export function PolicyTopics({
  passages,
  claims = [],
}: {
  passages: PolicyPassage[];
  claims?: PolicyClaim[];
}) {
  const [open, setOpen] = useState<PolicyTopic>();
  const byTopic = new Map<PolicyTopic, PolicyPassage[]>();
  for (const passage of passages)
    byTopic.set(passage.topic, [
      ...(byTopic.get(passage.topic) ?? []),
      passage,
    ]);
  const claimsByTopic = new Map<PolicyTopic, PolicyClaim[]>();
  for (const claim of claims)
    claimsByTopic.set(claim.topic, [
      ...(claimsByTopic.get(claim.topic) ?? []),
      claim,
    ]);
  const current = topics.find((t) => t.topic === open);
  const shown = (open && byTopic.get(open)) || [];
  const said = (open && claimsByTopic.get(open)) || [];
  const contactEmail = emailIn(byTopic.get("contact") ?? []);
  return (
    <section className="mt-8 grid gap-3" aria-labelledby="policy-topics-title">
      <div>
        <h2 id="policy-topics-title" className="text-xl font-semibold">
          The privacy policy at a glance
        </h2>
        <p className="text-sm text-muted">
          Press a topic to read what the policy says about it.
        </p>
      </div>
      <ul className="grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
        {topics.map(({ topic, label, question, icon }) => {
          const passagesHere = byTopic.get(topic) ?? [];
          const summary = claimsByTopic.get(topic) ?? [];
          // A topic counts as found with either a passage or an AI statement.
          const rows = [...passagesHere, ...summary];
          const headings = [...new Set(passagesHere.map((row) => row.heading))];
          const email = topic === "contact" ? contactEmail : undefined;
          return (
            <li key={topic} className="min-w-0">
              <Card
                render={(props) => (
                  <button
                    {...(props as object)}
                    type="button"
                    disabled={!rows.length}
                    onClick={() => setOpen(topic)}
                    aria-haspopup={rows.length ? "dialog" : undefined}
                  />
                )}
                className="h-full w-full min-w-0 cursor-pointer gap-1.5 p-3 text-start transition-colors hover:bg-default/60 focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default disabled:bg-transparent disabled:shadow-none disabled:ring-1 disabled:ring-separator disabled:hover:bg-transparent"
              >
                <span className="flex items-center justify-between gap-2">
                  <span
                    aria-hidden="true"
                    className={
                      "grid size-7 place-items-center rounded-full [&_svg]:size-3.5 " +
                      (rows.length
                        ? "bg-accent/15 text-accent"
                        : "bg-default text-muted")
                    }
                  >
                    <ReportIcon name={icon} />
                  </span>
                  {rows.length > 0 ? (
                    <Chip size="sm" variant="soft">
                      <Chip.Label>
                        {headings.length || summary.length}{" "}
                        {headings.length
                          ? headings.length === 1
                            ? "section"
                            : "sections"
                          : summary.length === 1
                            ? "point"
                            : "points"}
                      </Chip.Label>
                    </Chip>
                  ) : (
                    <Chip size="sm" variant="soft" color="warning">
                      <Chip.Label>Not found</Chip.Label>
                    </Chip>
                  )}
                </span>
                <span
                  className={
                    "text-sm font-semibold" + (rows.length ? "" : " text-muted")
                  }
                >
                  {label}
                </span>
                <span className="line-clamp-2 text-xs text-muted">
                  {email ? (
                    <span className="break-all">{email}</span>
                  ) : (
                    (summary[0]?.text ?? headings[0] ?? question)
                  )}
                </span>
              </Card>
            </li>
          );
        })}
      </ul>
      <Modal.Backdrop
        isOpen={Boolean(open)}
        onOpenChange={(isOpen) => !isOpen && setOpen(undefined)}
      >
        <Modal.Container size="lg" scroll="inside">
          <Modal.Dialog className="min-w-0">
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <Modal.Heading>{current?.label}</Modal.Heading>
              <p className="text-sm text-muted">{current?.question}</p>
            </Modal.Header>
            <Modal.Body className="grid gap-4">
              {open === "contact" && contactEmail && (
                <a
                  href={"mailto:" + contactEmail}
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                    className: "justify-self-start",
                  })}
                >
                  Email {contactEmail}
                </a>
              )}
              {said.length > 0 && (
                <section className="grid gap-2" aria-label="In plain words">
                  <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                    In plain words
                  </h3>
                  <ul className="grid list-none gap-2 p-0">
                    {said.map((claim) => {
                      const chip = confidenceChip[claim.confidence];
                      return (
                        <li key={claim.text}>
                          <Card variant="secondary" className="gap-2 p-3">
                            <p className="text-sm leading-relaxed">
                              {claim.text}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <Chip size="sm" variant="soft" color={chip.color}>
                                <Chip.Label>{chip.label}</Chip.Label>
                              </Chip>
                              <span className="text-xs text-muted">
                                Based on: “{claim.quote}”
                              </span>
                            </div>
                          </Card>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {said.length > 0 && shown.length > 0 && (
                <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                  From the policy
                </h3>
              )}
              {shown.map((passage) => (
                <article key={passage.id} className="grid gap-1.5">
                  <h3 className="text-sm font-semibold">{passage.heading}</h3>
                  <blockquote className="rounded-lg border-s-2 border-accent/40 bg-default/40 px-3 py-2 text-sm leading-relaxed whitespace-pre-line">
                    {passage.excerpt}
                  </blockquote>
                  {passage.url && (
                    <Link
                      className="text-xs"
                      href={passage.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open the policy
                      <Link.Icon />
                    </Link>
                  )}
                </article>
              ))}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </section>
  );
}
