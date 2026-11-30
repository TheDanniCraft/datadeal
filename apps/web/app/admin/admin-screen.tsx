import type { ReactNode } from "react";
import type { Role } from "@datadeal/database";
import { AccountScreen } from "../account/account-ui";
import { AdminTabs } from "./admin-tabs";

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
      <AdminTabs
        current={path}
        tabs={tabs
          .filter(([, , admin]) => !admin || role === "admin")
          .map(([label, href]) => ({ label, href }))}
      />
      {children}
    </AccountScreen>
  );
}
