"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { buttonVariants } from "@heroui/styles/components/button";
import { cardVariants } from "@heroui/styles/components/card";
import { proPlanFeatures } from "../../lib/pro-plan";

type Billing = "monthly" | "yearly";

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="mt-1 size-4 shrink-0 text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

function Features({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0! grid list-none gap-2.5 p-0! text-sm">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <Check />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function PricingPlans({
  free,
  monthly,
  yearly,
  yearlyPerMonth,
  savingPercent,
  checkoutHref,
}: {
  free: string;
  monthly: string;
  yearly: string;
  yearlyPerMonth: string;
  savingPercent: number;
  checkoutHref: string | null;
}) {
  const [billing, setBilling] = useState<Billing>("yearly");
  const yearlySelected = billing === "yearly";
  return (
    <div className="grid gap-8">
      <ToggleButtonGroup
        aria-label="Billing period"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[billing]}
        onSelectionChange={(keys) => {
          const [value] = keys;
          if (value === "monthly" || value === "yearly") setBilling(value);
        }}
        className="mx-auto"
      >
        <ToggleButton id="monthly">Monthly</ToggleButton>
        <ToggleButton id="yearly" className="gap-2">
          <ToggleButtonGroup.Separator />
          Yearly
          {savingPercent > 0 && (
            <Chip size="sm" color="success" variant="soft">
              {`−${savingPercent}%`}
            </Chip>
          )}
        </ToggleButton>
      </ToggleButtonGroup>

      <div className="mx-auto grid w-full max-w-4xl gap-4 md:grid-cols-2">
        <section
          aria-labelledby="plan-free"
          className={cardVariants().base({
            className: "gap-6 p-6 md:p-8",
          })}
        >
          <div className="grid gap-1">
            <h2 id="plan-free" className="m-0! text-lg font-semibold">
              Free
            </h2>
            <p className="m-0! text-sm text-muted">
              The rating and the evidence behind it.
            </p>
          </div>
          <p className="m-0! flex items-baseline gap-1.5">
            <strong className="text-5xl font-semibold tracking-tight">
              {free}
            </strong>
            <span className="text-sm text-muted">forever</span>
          </p>
          <Link
            className={buttonVariants({
              variant: "secondary",
              className: "w-full",
            })}
            href="/"
          >
            Check a website
          </Link>
          <Features
            items={[
              "Privacy rating and verdict",
              "Key findings with linked sources",
              "Save sites to your Library",
              "Browser extension for quick checks",
            ]}
          />
        </section>

        <section
          aria-labelledby="plan-pro"
          className={cardVariants().base({
            className: "gap-6 p-6 md:p-8",
          })}
        >
          <div className="grid gap-1">
            <div className="flex items-center justify-between gap-3">
              <h2 id="plan-pro" className="m-0! text-lg font-semibold">
                DataDeal Pro
              </h2>
              {yearlySelected && savingPercent > 0 && (
                <Chip size="sm" color="accent" variant="primary">
                  Best value
                </Chip>
              )}
            </div>
            <p className="m-0! text-sm text-muted">
              Every advanced report, without ads.
            </p>
          </div>
          <div className="grid gap-1">
            <p className="m-0! flex items-baseline gap-1.5">
              <strong className="text-5xl font-semibold tracking-tight tabular-nums">
                {yearlySelected ? yearlyPerMonth : monthly}
              </strong>
              <span className="text-sm text-muted">/ month</span>
            </p>
            <p className="m-0! text-sm text-muted">
              {yearlySelected
                ? `${yearly} billed yearly`
                : "Billed monthly, cancel anytime"}
            </p>
          </div>
          {checkoutHref ? (
            <Link
              className={buttonVariants({
                variant: "primary",
                className: "w-full",
              })}
              href={checkoutHref}
            >
              Get Pro
            </Link>
          ) : (
            <p className="m-0! rounded-xl bg-default px-3 py-2.5 text-center text-sm text-muted">
              Pro is not available right now.
            </p>
          )}
          <Features
            items={[
              "Everything in Free",
              ...proPlanFeatures,
              "Interactive data flows",
              "Scan history and policy changes",
            ]}
          />
        </section>
      </div>
    </div>
  );
}
