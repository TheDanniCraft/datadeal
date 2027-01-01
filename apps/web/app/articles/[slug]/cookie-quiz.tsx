"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { Findings, TryIt } from "./try-it";
import { Answer, Choices, Tally } from "./answer";

const cookies = [
  {
    name: "session_id",
    domain: "the site itself",
    stays: "until you close the browser",
    tracks: false,
    why: "A long random code, but only this site reads it, and it is gone when you leave. It keeps you logged in.",
  },
  {
    name: "IDE",
    domain: "doubleclick.net",
    stays: "more than a year",
    tracks: true,
    why: "The domain gives it away. DoubleClick is Google’s advertising network, and it is on many other sites too.",
  },
  {
    name: "cookie_consent",
    domain: "the site itself",
    stays: "one year",
    tracks: false,
    why: "It stays long, but it only remembers your answer to the banner. Without it, you would be asked every time.",
  },
  {
    name: "_fbp",
    domain: "the site itself",
    stays: "three months",
    tracks: true,
    why: "The tricky one. It looks like the site’s own cookie, but Meta’s script puts it there and reads it.",
  },
  {
    name: "__cf_bm",
    domain: "the site itself",
    stays: "30 minutes",
    tracks: false,
    why: "Cloudflare’s bot check. It recognises your browser, but forgets it after half an hour.",
  },
] as const;

/** Five cookies as the browser's tools show them: tracker or not? */
export function CookieQuiz() {
  const [answers, setAnswers] = useState<readonly boolean[]>([]);
  const [open, setOpen] = useState(false);
  const index = answers.length - (open ? 1 : 0);
  const cookie = cookies[index];
  const points = answers.filter(
    (answer, at) => answer === cookies[at].tracks,
  ).length;
  if (!cookie)
    return (
      <TryIt
        title={`${points} of ${cookies.length} right`}
        intro={
          points === cookies.length
            ? "You are ready for the real thing. Open the tools and look at a site you use every day."
            : "The name says little. Ask who set it, how long it stays and whether that company is on other sites too."
        }
      >
        <Tally
          results={answers.map((answer, at) => answer === cookies[at].tracks)}
        />
        <Button
          variant="secondary"
          className="justify-self-start"
          onPress={() => setAnswers([])}
        >
          Play again
        </Button>
      </TryIt>
    );
  const answer = (tracks: boolean) => {
    setAnswers([...answers, tracks]);
    setOpen(true);
  };
  return (
    <TryIt
      title="Tracker or not?"
      intro={`Cookie ${index + 1} of ${cookies.length}. This is what you would see in the list.`}
    >
      <Findings
        rows={[
          ["Name", cookie.name],
          ["Domain", cookie.domain],
          ["Stays", cookie.stays],
        ]}
      />
      <Choices
        options={[
          [true, "Tracker"],
          [false, "Harmless"],
        ]}
        picked={open ? answers[index] : undefined}
        isRight={(tracks) => tracks === cookie.tracks}
        onPick={answer}
      />
      <div aria-live="polite" className="grid gap-4 empty:hidden">
        {open && (
          <>
            <Answer
              status={answers[index] === cookie.tracks ? "success" : "danger"}
              title={answers[index] === cookie.tracks ? "Right" : "Wrong"}
            >
              {cookie.why}
            </Answer>
            <Button
              className="justify-self-start"
              onPress={() => setOpen(false)}
            >
              {index + 1 < cookies.length ? "Next cookie" : "Show my result"}
            </Button>
          </>
        )}
      </div>
    </TryIt>
  );
}
