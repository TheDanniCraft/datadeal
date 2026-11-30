import { Chip } from "@heroui/react/chip";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "../../../lib/auth";
import { localPointsEnabled, pointsEnabled } from "../../../lib/local-reward";
import { database } from "../../../lib/reports";
import {
  AccountBalance,
  AccountCard,
  AccountEmpty,
  AccountRow,
  AccountScreen,
  AccountSection,
  signed,
} from "../account-ui";
import {
  defaultReportPointCost,
  flightCap,
} from "@datadeal/contracts/paper-plane";
import { pointOperations as operations } from "./operations";
import { LocalDate } from "../../../lib/local-date";
import { RewardFromQuery } from "../../rewards/reward-modal";
import { FlyForPoints } from "./fly-for-points";
import { CappedList } from "../capped-list";
import { BuyPoints } from "./buy-points";
import {
  describePointPacks,
  purchasablePointPacks,
} from "../../../lib/point-packs";
export default async function RewardsWallet() {
  if (!pointsEnabled() || !database) notFound();
  // Earning points needs a rewarded ad unit; only the local sample one exists.
  const earn = localPointsEnabled();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/account?returnTo=/account/rewards");
  const wallet = await database.reportPointWallet(session.user.id);
  const packs = purchasablePointPacks()?.packs;
  return (
    <AccountScreen
      title="Points"
      description={
        earn
          ? "Points open advanced reports without an ad, keep sites updated and pay for Developer API requests. Earn them by flying the paper plane, or buy a pack."
          : "Points open advanced reports, skip the scan queue, keep watched sites updated and pay for Developer API requests. Buy a pack to get them."
      }
      current="/account/rewards"
    >
      <AccountCard>
        <AccountBalance
          points={wallet.balance}
          note={
            !packs
              ? "Point packs are currently unavailable."
              : !session.user.emailVerified
                ? "Verify your email before buying points."
                : `An unlock costs ${defaultReportPointCost} points.`
          }
        >
          {packs && session.user.emailVerified && (
            <BuyPoints
              packs={describePointPacks(packs)}
              returnTo="/account/rewards"
            />
          )}
        </AccountBalance>
      </AccountCard>
      {earn ? (
        <>
          <FlyForPoints
            freeFlights={wallet.tickets.map((ticket) => ticket.id)}
          />
          <RewardFromQuery signedIn />
        </>
      ) : (
        <AccountCard>
          <AccountRow
            title="Earn points (coming soon)"
            description={`Watch a short ad, then fly the paper plane for 1–${flightCap} points.`}
          />
        </AccountCard>
      )}
      <AccountSection title="Recent activity">
        {wallet.activity.length ? (
          <AccountCard>
            <CappedList>
              {wallet.activity.map((entry) => (
                <AccountRow
                  key={entry.id}
                  title={operations[entry.operation] ?? "Points"}
                  description={<LocalDate value={entry.created_at} />}
                >
                  <Chip
                    size="sm"
                    color={entry.delta > 0 ? "success" : "default"}
                    className="font-semibold tabular-nums"
                  >
                    {signed(entry.delta)}
                  </Chip>
                </AccountRow>
              ))}
            </CappedList>
          </AccountCard>
        ) : (
          <AccountEmpty symbol="points" title="No point activity yet">
            Points you earn or spend appear here.
          </AccountEmpty>
        )}
      </AccountSection>
    </AccountScreen>
  );
}
