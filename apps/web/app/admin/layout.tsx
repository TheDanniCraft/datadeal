import type { ReactNode } from "react";
import { requireStaffPage } from "../../lib/moderation-auth";
import { StaffProvider } from "../account/staff-navigation";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireStaffPage();
  return (
    <StaffProvider staff>
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </StaffProvider>
  );
}
