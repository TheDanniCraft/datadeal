import {
  flightCap,
  survivalProbability,
} from "@datadeal/contracts/paper-plane";

const percent = (points: number) =>
  `${Number((survivalProbability(points) * 100).toFixed(1))}%`;

/** The chance to win, shown before the ad: Google requires it for random rewards. */
export function FlightOdds() {
  return (
    <>
      The plane is still flying at 50 points in {percent(50)} of flights, at 150
      in {percent(150)}, at 250 in {percent(250)} and at {flightCap} in{" "}
      {percent(flightCap)}.
    </>
  );
}
