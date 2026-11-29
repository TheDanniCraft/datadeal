import type { ReactNode } from "react";
import { allowed, moderationCaller } from "../../lib/moderation-auth";
import { StaffProvider } from "./staff-navigation";

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const caller = await moderationCaller();
  return (
    <StaffProvider staff={allowed(caller?.role ?? null)}>
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </StaffProvider>
  );
}
