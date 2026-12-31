"use client";

import { useState } from "react";
import { Switch } from "@heroui/react";
import { TryIt } from "./try-it";

type Shields = { window: boolean; vpn: boolean; signedIn: boolean };
type Sight = { level: "all" | "some" | "none"; text: string };

/** Who could be watching, from close to far away, and what they still see. */
const watchers: readonly {
  name: string;
  sees: (shields: Shields) => Sight;
}[] = [
  {
    name: "Others who use your computer",
    sees: ({ window }) =>
      window
        ? {
            level: "some",
            text: "No history. But downloads and bookmarks stay.",
          }
        : { level: "all", text: "Every page, in the history." },
  },
  {
    name: "Whoever runs the Wi-Fi",
    sees: ({ vpn }) =>
      vpn
        ? { level: "none", text: "Only that you use a VPN." }
        : { level: "some", text: "Which websites, but not which pages." },
  },
  {
    name: "Your internet provider",
    sees: ({ vpn }) =>
      vpn
        ? { level: "none", text: "Only that you use a VPN." }
        : { level: "some", text: "Which websites, but not which pages." },
  },
  {
    name: "The VPN company",
    sees: ({ vpn }) =>
      vpn
        ? {
            level: "some",
            text: "Which websites. It has taken your provider’s place.",
          }
        : { level: "none", text: "Nothing. You don’t use one." },
  },
  {
    name: "The website",
    sees: ({ window, vpn, signedIn }) =>
      signedIn
        ? { level: "all", text: "You, by name. You have signed in." }
        : window
          ? {
              level: "some",
              text: `Everything you do in this visit${vpn ? "" : ", and your IP address"}. It doesn’t get your old cookies.`,
            }
          : {
              level: "all",
              text: vpn
                ? "Everything you do, and your earlier visits."
                : "Everything you do, your earlier visits and your IP address.",
            },
  },
  {
    name: "Ad companies on the website",
    sees: ({ window, vpn, signedIn }) =>
      signedIn
        ? {
            level: "all",
            text: "Possibly your email address, if the site passes it on.",
          }
        : window
          ? {
              level: "some",
              text: `A new visitor. Your fingerprint${vpn ? "" : " and IP address"} may still give you away.`,
            }
          : { level: "all", text: "You, from many other websites." },
  },
];

const looks = {
  all: { word: "Sees you", tone: "text-danger" },
  some: { word: "Sees a part", tone: "text-warning" },
  none: { word: "Sees no websites", tone: "text-success" },
} as const;

/** Switches for a private window and a VPN, and what each of them changes. */
export function WhoSeesIt() {
  const [shields, setShields] = useState<Shields>({
    window: false,
    vpn: false,
    signedIn: false,
  });
  const names: Record<keyof Shields, string> = {
    window: "Private window",
    vpn: "VPN",
    signedIn: "Signed in to the site",
  };
  return (
    <TryIt
      title="Who sees what you do?"
      intro="Flip the switches and watch who drops out. Nobody disappears from the list for good."
    >
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {(Object.keys(names) as (keyof Shields)[]).map((key) => (
          <Switch
            key={key}
            isSelected={shields[key]}
            onChange={(on) => setShields({ ...shields, [key]: on })}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              {names[key]}
            </Switch.Content>
          </Switch>
        ))}
      </div>
      <ul className="mt-0! list-none! divide-y divide-separator rounded-2xl border border-border bg-background px-4! sm:px-5! [&>li]:mt-0!">
        {watchers.map(({ name, sees }) => {
          const { level, text } = sees(shields);
          const { word, tone } = looks[level];
          return (
            <li
              key={name}
              className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[1fr_auto]"
            >
              <p className="font-medium">{name}</p>
              <p className={`text-sm! font-semibold sm:text-end ${tone}`}>
                {word}
              </p>
              <p className="text-sm! text-muted sm:col-span-2">{text}</p>
            </li>
          );
        })}
      </ul>
    </TryIt>
  );
}
