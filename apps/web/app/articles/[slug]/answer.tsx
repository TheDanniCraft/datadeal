"use client";

import type { ReactNode } from "react";
import { Alert, Button } from "@heroui/react";

/** A tick in a green circle or a cross in a red one. */
export function Mark({
  right,
  className = "size-5",
}: {
  right: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={right ? "Right" : "Wrong"}
      className={`shrink-0 ${right ? "text-success" : "text-danger"} ${className}`}
    >
      <circle cx={12} cy={12} r={11} className="fill-current" />
      <path
        d={right ? "m6.5 12.5 3.5 3.5 7.5-8" : "m8 8 8 8m0-8-8 8"}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="fill-none stroke-background"
      />
    </svg>
  );
}

/** The colours of something that turned out right or wrong. */
export const marked = (right: boolean) =>
  right
    ? "bg-success/15! text-foreground! ring-2 ring-success ring-inset"
    : "bg-danger/15! text-foreground! ring-2 ring-danger ring-inset";

/** Says how an answer turned out: green, red, or amber for in between. */
export function Answer({
  status,
  title,
  children,
}: {
  status: "success" | "danger" | "warning";
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Alert
      status={status}
      className={
        "shadow-none " +
        {
          success: "bg-success/12",
          danger: "bg-danger/12",
          warning: "bg-warning/12",
        }[status]
      }
    >
      <Alert.Indicator>
        {status === "warning" ? undefined : (
          <Mark right={status === "success"} />
        )}
      </Alert.Indicator>
      <Alert.Content>
        <Alert.Title className="text-base font-semibold">{title}</Alert.Title>
        {children && (
          <div className="text-base text-foreground">{children}</div>
        )}
      </Alert.Content>
    </Alert>
  );
}

/**
 * The answers to choose from. They stay after the choice, so it is plain
 * which one was picked and which one was right.
 */
export function Choices<Value extends string | boolean>({
  options,
  picked,
  isRight,
  onPick,
  className = "flex flex-wrap gap-3",
}: {
  options: readonly (readonly [value: Value, label: string])[];
  picked: Value | undefined;
  isRight: (value: Value) => boolean;
  onPick: (value: Value) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      {options.map(([value, label]) => {
        const shown =
          picked !== undefined && (value === picked || isRight(value));
        return (
          <Button
            key={String(value)}
            variant="secondary"
            isDisabled={picked !== undefined}
            className={shown ? `opacity-100! ${marked(isRight(value))}` : ""}
            onPress={() => onPick(value)}
          >
            {shown && <Mark right={isRight(value)} />}
            {label}
          </Button>
        );
      })}
    </div>
  );
}

/** All answers of a game at a glance. */
export function Tally({ results }: { results: readonly boolean[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {results.map((right, index) => (
        <Mark key={index} right={right} className="size-7" />
      ))}
    </div>
  );
}
