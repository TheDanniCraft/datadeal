"use client";

import { useState } from "react";
import { Button, Form, Input, Label, TextField } from "@heroui/react";
import Link from "next/link";
import { textLink } from "../../lib/link-style";
import { Turnstile } from "./turnstile";

type State = "open" | "sending" | "sent" | "busy" | "unchecked" | "failed";

const problems: Partial<Record<State, string>> = {
  busy: "A lot of people are signing up right now. Try again in an hour.",
  unchecked: "We couldn’t check that you aren’t a bot. Try again.",
  failed: "That didn’t work. Try again in a moment.",
};

/** Signs readers up for new articles by email. */
export function NewsletterForm({ siteKey }: { siteKey: string }) {
  const [state, setState] = useState<State>("open");

  /** Cloudflare is only contacted once somebody turns to the form. */
  const [touched, setTouched] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const signUp = async (form: FormData) => {
    setState("sending");
    try {
      const response = await fetch("/api/v1/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(form.get("email")).trim(),
          website: String(form.get("website") ?? ""),
          token,
        }),
      });
      setState(
        response.ok
          ? "sent"
          : response.status === 429
            ? "busy"
            : response.status === 422
              ? "unchecked"
              : "failed",
      );
    } catch {
      setState("failed");
    }
    setToken(null);
    setAttempt(attempt + 1);
  };

  return (
    <section
      aria-labelledby="newsletter-title"
      className="grid gap-6 rounded-3xl bg-surface p-6 shadow-surface md:grid-cols-2 md:items-center md:gap-10 md:p-10"
    >
      <div className="grid gap-2">
        <h2
          id="newsletter-title"
          className="text-2xl font-semibold tracking-tight text-balance"
        >
          New articles by email
        </h2>
        <p className="text-pretty text-muted">
          A mail when there is something new to read, and nothing else. We don’t
          track whether you open it. Prefer a feed reader? Use the{" "}
          <a className={textLink} href="/articles/feed.xml">
            RSS feed
          </a>
          .
        </p>
      </div>
      <div aria-live="polite" onFocusCapture={() => setTouched(true)}>
        {state === "sent" ? (
          <p className="text-lg font-medium text-pretty">
            Almost there. Click the link in the mail we just sent you.
          </p>
        ) : (
          <Form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (token) void signUp(new FormData(event.currentTarget));
            }}
          >
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <TextField name="email" type="email" isRequired>
                <Label>Email address</Label>
                <Input
                  autoComplete="email"
                  placeholder="you@example.com"
                  maxLength={254}
                />
              </TextField>
              <Button
                type="submit"
                isDisabled={state === "sending" || (touched && !token)}
              >
                Sign up
              </Button>
            </div>
            {/* A trap for programs that fill in every field. */}
            <input
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />
            {touched && (
              <Turnstile
                key={attempt}
                siteKey={siteKey}
                onToken={setToken}
                onFailed={() => setState("unchecked")}
              />
            )}
            {problems[state] && (
              <p className="text-sm text-danger">{problems[state]}</p>
            )}
            <p className="text-sm text-muted">
              You can unsubscribe in every mail. See{" "}
              <Link className={textLink} href="/privacy#newsletter">
                Privacy
              </Link>
              .
            </p>
          </Form>
        )}
      </div>
    </section>
  );
}
