"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { buttonVariants } from "@heroui/styles";
import { AccountIcon } from "./account-icon";

const Staff = createContext(false);

/** Tells the account navigation whether the signed-in user is a moderator or admin. */
export function StaffProvider({
  staff,
  children,
}: {
  staff: boolean;
  children: ReactNode;
}) {
  return <Staff.Provider value={staff}>{children}</Staff.Provider>;
}

/** The "Admin" entry, shown only to moderators and admins. */
export function AdminNavigationLink({ current }: { current: string }) {
  const staff = useContext(Staff);
  if (!staff) return null;
  const active = current === "/admin" || current.startsWith("/admin/");
  return (
    <Link
      href="/admin"
      className={buttonVariants({
        variant: active ? "secondary" : "ghost",
        className: "min-h-11 justify-start gap-3",
      })}
      aria-current={active ? "page" : undefined}
    >
      <AccountIcon name="shield" />
      <span>Admin</span>
    </Link>
  );
}
