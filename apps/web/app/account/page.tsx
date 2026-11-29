import { Alert } from "@heroui/react/alert";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "../../lib/auth";
import { pointsEnabled } from "../../lib/local-reward";
import { database } from "../../lib/reports";
import { accountReturnPath } from "../../lib/account-return";
import {
  creditCheckoutReturnPrefix,
  proCheckoutReturnPath,
} from "../../lib/checkout-return";
import { AccountForm } from "./account-form";
import { DeleteAccount } from "./delete-account";
import { PrivacyProfile } from "./privacy-profile";
import {
  AccountCard,
  AccountIcon,
  AccountRow,
  AccountScreen,
  AccountSection,
} from "./account-ui";
import { buttonVariants, linkVariants } from "@heroui/styles";
import { AccountOverview } from "./overview";
import { ItemCard } from "@heroui-pro/react/item-card";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[]; error?: string }>;
}) {
  const query = await searchParams;
  const returnTo = accountReturnPath(query.returnTo);
  const returningFromProCheckout =
    returnTo.startsWith(proCheckoutReturnPath) ||
    returnTo.startsWith("/account/billing?subscription_id=");
  const returningFromCreditCheckout =
    returnTo.startsWith(creditCheckoutReturnPrefix) ||
    returnTo.startsWith("/account/developer?order_id=");
  const checkingMembership = returnTo === "/account/billing";
  let heading = "Sign in to DataDeal";
  let instructions =
    "Enter your email to sign in or create an account. Your one-time link expires in 10 minutes.";
  if (checkingMembership || returningFromProCheckout) {
    heading = checkingMembership
      ? "Sign in to view your membership"
      : "Check your Pro subscription";
    instructions =
      "Use the email you used for DataDeal. If you’ve already paid, signing in opens your existing membership.";
  } else if (returningFromCreditCheckout) {
    heading = "Check your point purchase";
    instructions =
      "Sign in to the DataDeal account that bought the points to see your balance and receipt.";
  }
  const session = await auth?.api.getSession({ headers: await headers() });
  if (session && returnTo !== "/account") redirect(returnTo);
  if (!session)
    return (
      <div className="mx-auto grid min-h-[65vh] w-full max-w-md grid-cols-1 content-center gap-5 py-10">
        <ItemCard className="block w-full min-w-0 p-6 shadow-surface md:p-9">
          <ItemCard.Content className="gap-3">
            <ItemCard.Icon>
              <AccountIcon name="mail" />
            </ItemCard.Icon>
            <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
            <ItemCard.Description className="whitespace-normal">
              {instructions}
            </ItemCard.Description>
            {query.error && (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    Your sign-in link is invalid or has expired. Request a new
                    one below.
                  </Alert.Title>
                </Alert.Content>
              </Alert>
            )}
            {auth ? (
              <AccountForm signedIn={false} returnTo={returnTo} />
            ) : (
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    Sign-in is unavailable in this environment.
                  </Alert.Title>
                </Alert.Content>
              </Alert>
            )}
          </ItemCard.Content>
        </ItemCard>
        <p className="text-center text-sm text-muted">
          Building with DataDeal?{" "}
          <Link className={linkVariants().base()} href="/developers">
            Read the API docs
          </Link>
        </p>
      </div>
    );
  const profile =
    database && (await database.hasPro(session.user.id))
      ? ((await database.privacyProfile(session.user.id)) ?? "standard")
      : null;
  return (
    <AccountScreen
      title="Account"
      description={"Signed in as " + session.user.email}
      current="/account"
    >
      <AccountOverview userId={session.user.id} points={pointsEnabled()} />
      {profile && (
        <AccountSection
          title="Privacy profile"
          description="How strictly reports judge what sites do with your data."
        >
          <PrivacyProfile saved={profile} />
        </AccountSection>
      )}
      <AccountSection title="Settings">
        <AccountCard>
          <AccountRow
            title="Your data"
            description="Profile, Pro billing records, unlocked reports, points, point packs and API activity (including earlier API credits), as one file."
          >
            <a
              href="/api/v1/account/export"
              className={buttonVariants({ size: "sm", variant: "secondary" })}
            >
              Download
            </a>
          </AccountRow>
          <AccountRow
            title="Sign out"
            description={"Signed in as " + session.user.email}
          >
            <AccountForm signedIn />
          </AccountRow>
          <AccountRow
            title="Delete account"
            description="We email you a link to confirm. Active subscriptions end first."
          >
            <DeleteAccount />
          </AccountRow>
        </AccountCard>
      </AccountSection>
    </AccountScreen>
  );
}
