import type { Metadata } from "next";
import { requireStaffPage } from "../../../lib/moderation-auth";
import { AccountEmpty } from "../../account/account-ui";
import { AdminScreen } from "../admin-screen";
import { ModerationLogTable } from "../admin-actions";

export const metadata: Metadata = {
  title: "Moderation log",
  robots: { index: false, follow: false },
};

export default async function ModerationLogPage() {
  const { role, database } = await requireStaffPage();
  const entries = await database.moderationLog(200);
  return (
    <AdminScreen
      title="Moderation log"
      description="Every moderation action, newest first. Each entry is chained to the one before by its hash, so a changed or removed entry shows."
      path="/admin/log"
      role={role}
    >
      {entries.length ? (
        <ModerationLogTable
          entries={entries.map((entry) => ({
            ...entry,
            at: new Date(entry.at).toISOString(),
          }))}
        />
      ) : (
        <AccountEmpty symbol="shield" title="Nothing logged yet">
          Moderation actions appear here as they happen.
        </AccountEmpty>
      )}
    </AdminScreen>
  );
}
