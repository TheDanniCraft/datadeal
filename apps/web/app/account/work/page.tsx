import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { siteConfig } from "@datadeal/config";
import { auth } from "../../../lib/auth";
import { database } from "../../../lib/reports";
import { AccountScreen } from "../account-ui";
import { WorkMode } from "./work-mode";

export const metadata = { title: "Work mode" };

export default async function WorkPage() {
  if (!database || !auth) notFound();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/account?returnTo=/account/work");
  const [summary, history] = await Promise.all([
    database.volunteerSummary(session.user.id),
    database.volunteerHistory(session.user.id),
  ]);
  return (
    <AccountScreen
      title="Work mode"
      description="Lend your browser to DataDeal's scan queue. It measures sites that turn our scanner away, plus a few the scanner checks anyway, in a scan window of its own. Results earn points once they are confirmed."
      current="/account/work"
    >
      <WorkMode
        initial={{
          ...summary,
          history: history.map((job) => ({
            ...job,
            at: new Date(job.at).toISOString(),
          })),
        }}
        extensionUrl={siteConfig().extensionUrl ?? undefined}
      />
    </AccountScreen>
  );
}
