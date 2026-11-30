import { headers } from "next/headers";
import {
  AccountCard,
  AccountEmpty,
  AccountLink,
  AccountRow,
  AccountScreen,
} from "../account-ui";
import { auth } from "../../../lib/auth";
import { DeleteAccount } from "../delete-account";

export default async function DeleteAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const session = await auth?.api.getSession({ headers: await headers() });
  return (
    <AccountScreen
      title="Delete account"
      description="Review and confirm permanent account removal."
      current={session ? "/account" : undefined}
    >
      {session && typeof token === "string" && /^[a-z0-9]{32}$/.test(token) ? (
        <AccountCard>
          <AccountRow
            title={"Delete " + session.user.email}
            description="This ends any DataDeal Pro subscriptions, deletes the account for good and signs you out."
          >
            <DeleteAccount token={token} />
            <AccountLink href="/account" secondary>
              Cancel
            </AccountLink>
          </AccountRow>
        </AccountCard>
      ) : (
        <AccountEmpty
          symbol="mail"
          title="Open the link from your email"
          action={
            <AccountLink href="/account" secondary>
              Back to account
            </AccountLink>
          }
        >
          {session
            ? "Use the newest deletion link we emailed you. Links expire after 10 minutes."
            : "Sign in, then open the newest deletion link we emailed you."}
        </AccountEmpty>
      )}
    </AccountScreen>
  );
}
