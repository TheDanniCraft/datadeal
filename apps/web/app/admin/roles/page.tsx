import type { Metadata } from "next";
import { Chip } from "@heroui/react/chip";
import { requireStaffPage } from "../../../lib/moderation-auth";
import {
  AccountCard,
  AccountRow,
  AccountSection,
} from "../../account/account-ui";
import { AdminScreen } from "../admin-screen";
import { AdminAction, RoleForm } from "../admin-actions";

export const metadata: Metadata = {
  title: "Roles",
  robots: { index: false, follow: false },
};

export default async function RolesPage() {
  const { role, user, database } = await requireStaffPage({ admin: true });
  const staff = await database.staffAccounts();
  return (
    <AdminScreen
      title="Roles"
      description="Moderators work the queue. Admins can also grant and remove roles."
      path="/admin/roles"
      role={role}
    >
      <AccountSection
        title="Grant a role"
        description="The person needs a DataDeal account first."
      >
        <AccountCard>
          <RoleForm />
        </AccountCard>
      </AccountSection>
      <AccountSection title="Moderators and admins">
        <AccountCard>
          {staff.map((member) => (
            <AccountRow
              key={member.userId}
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {member.email}
                  <Chip
                    size="sm"
                    variant="soft"
                    color={member.role === "admin" ? "accent" : "default"}
                  >
                    {member.role === "admin" ? "Admin" : "Moderator"}
                  </Chip>
                </span>
              }
              description={member.userId === user.id ? "You" : undefined}
            >
              {member.userId !== user.id && (
                <>
                  <AdminAction
                    endpoint="roles"
                    body={{
                      email: member.email,
                      role: member.role === "admin" ? "moderator" : "admin",
                    }}
                    label={
                      member.role === "admin" ? "Make moderator" : "Make admin"
                    }
                    done="Role changed"
                    variant="outline"
                  />
                  <AdminAction
                    endpoint="roles"
                    body={{ email: member.email, role: null }}
                    label="Remove role"
                    done="Role removed"
                    variant="danger"
                  />
                </>
              )}
            </AccountRow>
          ))}
        </AccountCard>
      </AccountSection>
    </AdminScreen>
  );
}
