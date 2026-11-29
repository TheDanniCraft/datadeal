import { Alert } from "@heroui/react/alert";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "../../../lib/auth";
import {
  checkoutAccountPath,
  isCreditRequestId,
} from "../../../lib/checkout-return";
import { database } from "../../../lib/reports";
import { pointsEnabled } from "../../../lib/local-reward";
import { AccountForm } from "../account-form";
import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import { AccountCard, AccountRow, AccountScreen } from "../account-ui";
import { CheckoutReturnNotice } from "../billing/checkout-return-notice";

export async function CreditReceipt({ reference }: { reference: string }) {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) {
    const target = checkoutAccountPath("credits", reference);
    redirect("/account?returnTo=" + encodeURIComponent(target));
  }
  const lookup = isCreditRequestId(reference)
    ? { requestId: reference }
    : { orderId: reference };
  // Point packs first; earlier credit packs are kept for history.
  const points = database
    ? await database.pointPackReceipt(
        session.user.id,
        isCreditRequestId(reference) ? reference : { orderId: reference },
      )
    : null;
  const receipt = points
    ? { status: points.status, credits: null }
    : database
      ? await database.creditReceiptDetails(session.user.id, lookup)
      : null;
  return (
    <AccountScreen
      current="/account/developer"
      title="Your purchase"
      description={`Signed in as ${session.user.email}.`}
    >
      {receipt ? (
        <CheckoutReturnNotice
          key={reference}
          kind="credits"
          reference={reference}
          receipt={receipt.status}
          credits={receipt.credits}
          points={points?.points ?? null}
        />
      ) : (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              Your purchase record is temporarily unavailable. Keep your receipt
              and refresh this page shortly.
            </Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      <AccountCard>
        {receipt && receipt.status !== "pending" ? (
          <AccountRow
            title="Points"
            description="See your balance and point activity."
          >
            <Link
              className={buttonVariants({ variant: "primary", size: "sm" })}
              href={pointsEnabled() ? "/account/rewards" : "/account/developer"}
            >
              View points
            </Link>
          </AccountRow>
        ) : (
          <AccountRow
            title="Used another DataDeal account for checkout?"
            description="Sign out to check this purchase with that account."
          >
            <div className="[&>form]:my-0">
              <AccountForm signedIn />
            </div>
          </AccountRow>
        )}
      </AccountCard>
    </AccountScreen>
  );
}
