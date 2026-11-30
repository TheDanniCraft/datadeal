import { Children, Fragment, isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { Card } from "@heroui/react/card";
import { Separator } from "@heroui/react/separator";
import { AccountNavigation } from "./account-navigation";

import { AccountIcon, type AccountSymbol } from "./account-icon";
export { AccountIcon } from "./account-icon";
export function AccountLink({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link
      className={buttonVariants({ variant: secondary ? "outline" : "primary" })}
      href={href}
    >
      {children}
    </Link>
  );
}

export function AccountScreen({
  title,
  description,
  current,
  children,
}: {
  title: string;
  description: string;
  current?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={
        current
          ? "mx-auto grid max-w-5xl items-start gap-6 py-8 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-16 md:py-16"
          : "mx-auto max-w-3xl py-8 md:py-16"
      }
    >
      {current && <AccountNavigation current={current} />}
      <section className="min-w-0 space-y-7 wrap-break-word">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {title}
          </h1>
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            {description}
          </p>
        </header>
        {children}
      </section>
    </div>
  );
}

export function AccountEmpty({
  symbol,
  title,
  children,
  action,
}: {
  symbol: AccountSymbol;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card>
      <EmptyState className="px-5 py-10">
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <AccountIcon name={symbol} />
          </EmptyState.Media>
          <EmptyState.Title>{title}</EmptyState.Title>
          <EmptyState.Description>{children}</EmptyState.Description>
        </EmptyState.Header>
        {action && <EmptyState.Content>{action}</EmptyState.Content>}
      </EmptyState>
    </Card>
  );
}

/** A titled group of settings: heading and description, optional action. */
export function AccountSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="grid min-w-0 gap-0.5">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && (
            <p className="max-w-prose text-sm text-muted">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Flattens arrays and fragments so each rendered row can be separated. */
function rows(
  children: ReactNode,
  prefix = "",
): { key: string; node: ReactNode }[] {
  return Children.toArray(children).flatMap((child, index) => {
    const key = prefix + ((isValidElement(child) && child.key) || index);
    return isValidElement<{ children?: ReactNode }>(child) &&
      child.type === Fragment
      ? rows(child.props.children, key + "/")
      : [{ key, node: child }];
  });
}

/** A card; its direct children are separated rows. */
export function AccountCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={"gap-0 overflow-hidden p-0 " + className}>
      {rows(children).map(({ key, node }, index) => (
        <Fragment key={key}>
          {index > 0 && <Separator />}
          {node}
        </Fragment>
      ))}
    </Card>
  );
}

/**
 * One setting or item: what it is on the left, its controls on the right.
 * On narrow rows the controls wrap below the text, never under the media.
 */
export function AccountRow({
  title,
  description,
  media,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  media?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 p-4">
      {media && <div className="shrink-0">{media}</div>}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-3">
        <div className="grid min-w-0 flex-1 basis-40 gap-0.5">
          <div className="text-sm font-medium">{title}</div>
          {description && (
            <div className="text-sm text-muted">{description}</div>
          )}
        </div>
        {children && (
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/** A point change with a real minus sign, e.g. "+25" or "−135". */
export function signed(delta: number) {
  return (
    (delta > 0 ? "+" : delta < 0 ? "−" : "±") +
    Math.abs(delta).toLocaleString("en")
  );
}

/** A point balance with what can be done with it. */
export function AccountBalance({
  points,
  note,
  children,
}: {
  points: number;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <AccountRow
      title={<span className="text-xs font-normal text-muted">Balance</span>}
      description={
        <>
          <span className="block text-3xl leading-tight font-semibold text-foreground tabular-nums">
            {points.toLocaleString("en")}
            <span className="ml-1.5 text-sm font-normal text-muted">
              {points === 1 ? "point" : "points"}
            </span>
          </span>
          {note && <span className="block text-xs">{note}</span>}
        </>
      }
    >
      {children}
    </AccountRow>
  );
}

/** A labelled number for usage and price blocks. */
export function AccountStat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="grid h-full grid-rows-[1fr_auto] gap-1 p-4">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-xl leading-tight font-semibold tabular-nums">
        {value}
      </span>
      {note && <span className="text-xs text-muted">{note}</span>}
    </div>
  );
}

/** Stats side by side, split by vertical separators (stacked on phones when asked). */
export function AccountStats({
  children,
  stackOnMobile = false,
}: {
  children: ReactNode;
  stackOnMobile?: boolean;
}) {
  return (
    <div className={stackOnMobile ? "flex flex-col sm:flex-row" : "flex"}>
      {rows(children).map(({ key, node: stat }, index) => (
        <Fragment key={key}>
          {index > 0 && stackOnMobile && <Separator className="sm:hidden" />}
          {index > 0 && (
            <Separator
              orientation="vertical"
              className={stackOnMobile ? "hidden sm:block" : undefined}
            />
          )}
          <div className="min-w-0 flex-1">{stat}</div>
        </Fragment>
      ))}
    </div>
  );
}
