"use client";

import Link from "next/link";
import { Accordion } from "@heroui/react";
import type { ReactNode } from "react";
import { textLink } from "../lib/link-style";

const questions: [id: string, question: string, answer: ReactNode][] = [
  [
    "free",
    "Is it free?",
    "Yes. Every report’s score, verdict, key findings and sources are free to read. Pro opens the advanced details and removes ads.",
  ],
  [
    "pay",
    "Can a website pay for a better score?",
    "No. Every site is scored by the same published rules, and the evidence behind the score is attached to each report.",
  ],
  [
    "current",
    "How current is a report?",
    "Each report shows its scan date. Anyone can request a new scan, and Pro members can watch a site and get an email when it changes.",
  ],
  [
    "before",
    "What does “Tracking starts before you choose” mean?",
    "The site stored an advertising or analytics ID, or contacted a tracking company, before you clicked anything in its cookie banner. EU law generally requires your consent first for anything a site doesn’t strictly need.",
  ],
  [
    "outside",
    "Why does “outside the EU” matter?",
    "Once data reaches a company or server outside the EU, EU privacy law can’t fully protect it there, so it costs more in the score.",
  ],
  [
    "owner",
    "My site was rated. What can I do?",
    <>
      Fix what the report shows and request a new scan. If you think a finding
      is wrong, use Report a problem on the report.{" "}
      <Link className={textLink} href="/reporting">
        How reporting works
      </Link>
    </>,
  ],
];

/** Short answers to what first-time visitors ask. */
export function HomeFaq() {
  return (
    <Accordion variant="surface">
      {questions.map(([id, question, answer]) => (
        <Accordion.Item id={id} key={id}>
          <Accordion.Heading>
            <Accordion.Trigger>
              {question}
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="leading-relaxed text-foreground">
              {answer}
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
