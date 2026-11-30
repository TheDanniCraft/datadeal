"use client";

import { Alert, Button, Form, Input, Label, TextField } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Seconds before the same link can be sent again. */
const resendAfter = 30;

type Problem = { title: string; description?: string };

export function AccountForm({
  signedIn,
  returnTo,
}: {
  signedIn: boolean;
  returnTo?: string;
}) {
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sentTo, setSentTo] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function request(email?: string) {
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(
        signedIn ? "/api/auth/sign-out" : "/api/auth/sign-in/magic-link",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(signedIn ? {} : { email, returnTo }),
        },
      );
      if (!response.ok)
        setProblem(
          response.status === 429
            ? {
                title: "Too many requests",
                description: "Wait a minute, then try again.",
              }
            : { title: "Couldn't send the link", description: "Try again." },
        );
      else if (signedIn) router.refresh();
      else {
        setSentTo(email ?? "");
        setWait(resendAfter);
      }
    } catch {
      setProblem({
        title: "Couldn't reach DataDeal",
        description: "Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  const problemAlert = problem && (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{problem.title}</Alert.Title>
        {problem.description && (
          <Alert.Description>{problem.description}</Alert.Description>
        )}
      </Alert.Content>
    </Alert>
  );

  if (sentTo)
    return (
      <div className="mt-3 grid gap-4">
        <Alert status="success" role="status">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Check your inbox</Alert.Title>
            <Alert.Description>
              We sent a sign-in link to{" "}
              <span className="font-medium break-all text-foreground">
                {sentTo}
              </span>
              . It works once and expires in 10 minutes.
            </Alert.Description>
          </Alert.Content>
        </Alert>
        {problemAlert}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            isDisabled={busy || wait > 0}
            onPress={() => request(sentTo)}
          >
            {wait > 0 ? `Send again in ${wait}s` : "Send again"}
          </Button>
          <Button
            variant="ghost"
            onPress={() => {
              setSentTo("");
              setProblem(null);
            }}
          >
            Use another address
          </Button>
        </div>
      </div>
    );

  return (
    <Form
      className={signedIn ? "items-start" : "mt-3 grid gap-4"}
      onSubmit={(event) => {
        event.preventDefault();
        const email = new FormData(event.currentTarget).get("email");
        void request(typeof email === "string" ? email.trim() : undefined);
      }}
    >
      {!signedIn && (
        <TextField name="email" type="email" isRequired>
          <Label>Email address</Label>
          <Input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={254}
            required
          />
        </TextField>
      )}
      <Button
        type="submit"
        variant={signedIn ? "outline" : "primary"}
        fullWidth={!signedIn}
        isPending={busy}
      >
        {signedIn ? "Sign out" : "Send sign-in link"}
      </Button>
      {problemAlert}
    </Form>
  );
}
