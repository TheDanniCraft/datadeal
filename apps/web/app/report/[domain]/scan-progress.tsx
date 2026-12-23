"use client";

import { ChainOfThought } from "@heroui-pro/react/chain-of-thought";
import { Reasoning } from "@heroui-pro/react/reasoning";
import type { ScanStage, ScanState } from "@datadeal/contracts";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const stageLabel: Record<ScanState, string> = {
  requested: "Scan requested",
  queued: "Waiting to start",
  discovering: "Discovering source documents",
  fetching: "Gathering evidence",
  rendering: "Measuring the browser visit",
  extracting: "Extracting document excerpts",
  technically_analyzing: "Analyzing browser observations",
  ai_analyzing: "Analyzing cited policy passages",
  scoring: "Calculating the rating",
  completed: "Report published",
  partially_completed: "Partial report published",
  failed: "Scan failed",
};

const phases: Record<ScanStage, string> = {
  homepage: "Homepage retrieval",
  sitemap: "Sitemap discovery",
  policy: "Policy retrieval",
  browser: "Browser measurement",
  analysis: "Policy analysis",
  publication: "Report publication",
};
export function ScanProgress({
  state,
  stages = [],
}: {
  state: ScanState;
  stages?: readonly ScanStage[];
}) {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [router]);
  const latest = stages.at(-1);
  const currentLabel = latest ? phases[latest] : stageLabel[state];
  return (
    <Reasoning
      status="streaming"
      autoExpand={false}
      isExpanded={expanded}
      onExpandedChange={setExpanded}
      className="my-3 min-w-0"
    >
      <Reasoning.Trigger
        headingLevel={2}
        className="max-w-full whitespace-nowrap text-foreground"
      >
        <span className="sr-only">Scan progress. </span>
        <span role="status" className="min-w-0 truncate">
          {currentLabel}
        </span>
        <Reasoning.Indicator />
      </Reasoning.Trigger>
      <Reasoning.Content>
        {expanded && (
          // Each step already shows its status as text.
          <ChainOfThought statusLabel={() => null}>
            <ChainOfThought.Step status="complete">
              <ChainOfThought.StepTitle>
                Request received
              </ChainOfThought.StepTitle>
              <ChainOfThought.StepDescription>
                Done
              </ChainOfThought.StepDescription>
            </ChainOfThought.Step>
            {stages.length ? (
              stages.map((phase, index) => {
                const active = index === stages.length - 1;
                return (
                  <ChainOfThought.Step
                    key={phase}
                    status={active ? "active" : "complete"}
                  >
                    <ChainOfThought.StepTitle>
                      {phases[phase]}
                    </ChainOfThought.StepTitle>
                    <ChainOfThought.StepDescription>
                      {active ? "In progress" : "Done"}
                    </ChainOfThought.StepDescription>
                  </ChainOfThought.Step>
                );
              })
            ) : (
              <ChainOfThought.Step status="active">
                <ChainOfThought.StepTitle>
                  Current status
                </ChainOfThought.StepTitle>
                <ChainOfThought.StepDescription>
                  {stageLabel[state]}
                </ChainOfThought.StepDescription>
              </ChainOfThought.Step>
            )}
          </ChainOfThought>
        )}
      </Reasoning.Content>
    </Reasoning>
  );
}
