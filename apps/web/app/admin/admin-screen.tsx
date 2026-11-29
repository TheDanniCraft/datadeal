import type { ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import type { Role } from "@datadeal/database";
import { AccountScreen } from "../account/account-ui";

const tabs = [
  ["Queue", "/admin", false],
  ["Log", "/admin/log", false],
  ["Roles", "/admin/roles", true],
] as const;

/** The account layout with the admin area's own section links. */
export function AdminScreen({
  title,
  description,
  path,
  role,
  children,
}: {
  title: string;
  description: string;
  path: string;
  role: Role;
  children: ReactNode;
}) {
  return (
    <AccountScreen title={title} description={description} current="/admin">
      <nav className="flex flex-wrap gap-1" aria-label="Admin sections">
        {tabs
          .filter(([, , admin]) => !admin || role === "admin")
          .map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className={buttonVariants({
                size: "sm",
                variant: path === href ? "secondary" : "ghost",
              })}
              aria-current={path === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
      </nav>
      {children}
    </AccountScreen>
  );
}
