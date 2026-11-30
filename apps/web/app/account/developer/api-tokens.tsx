"use client";

import {
  Alert,
  Button,
  Chip,
  Description,
  Form,
  Input,
  Label,
  Radio,
  RadioGroup,
} from "@heroui/react";
import type { ApiTokenRecord } from "@datadeal/database";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalDate } from "../../../lib/local-date";
import {
  AccountCard,
  AccountEmpty,
  AccountRow,
  AccountSection,
} from "../account-ui";

export function ApiTokens({
  records,
  scansEnabled,
}: {
  records: ApiTokenRecord[];
  scansEnabled: boolean;
}) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function update(
    method: "POST" | "PATCH" | "DELETE",
    body: { label: string; scope: ApiTokenRecord["scope"] } | { id: string },
  ) {
    setBusy(true);
    setToken("");
    setNotice("");
    try {
      const result = await fetch("/api/v1/account/api-tokens", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (result.status === 409 && method === "POST") {
        setNotice("Revoke an active token before creating another.");
        return;
      }
      if (!result.ok) throw new Error("Token change failed");
      if (method === "DELETE") setNotice("Token revoked.");
      else {
        const data: { token: string } = await result.json();
        setToken(data.token);
        setNotice(
          method === "POST"
            ? "Token created."
            : "Token rotated. The previous token no longer works.",
        );
      }
      router.refresh();
    } catch {
      setNotice("The token change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountSection
      title="API tokens"
      description="Give each integration its own token so you can rotate or revoke access individually."
    >
      <AccountCard>
        <Form
          className="grid gap-4 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const scope =
              form.get("scope") === "scans:request"
                ? "scans:request"
                : "reports:read";
            void update("POST", {
              label: String(form.get("label") ?? ""),
              scope,
            });
          }}
        >
          <div className="grid min-w-0 flex-1 basis-56 gap-1.5">
            <Label htmlFor="developer-token-label">Token name</Label>
            <Input
              id="developer-token-label"
              name="label"
              className="w-full"
              placeholder="My integration"
              maxLength={64}
              required
            />
          </div>
          {scansEnabled && (
            <RadioGroup
              name="scope"
              defaultValue="reports:read"
              orientation="horizontal"
              variant="secondary"
            >
              <Label>Access</Label>
              <Radio value="reports:read">
                <Radio.Content>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  Read reports
                </Radio.Content>
                <Description>Fetch published reports</Description>
              </Radio>
              <Radio value="scans:request">
                <Radio.Content>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  Request scans
                </Radio.Content>
                <Description>Queue scans and check their status</Description>
              </Radio>
            </RadioGroup>
          )}
          <Button
            type="submit"
            isDisabled={busy}
            className="justify-self-start"
          >
            Create token
          </Button>
        </Form>
        {notice && (
          <div className="px-4 py-3">
            <Alert status="default">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{notice}</Alert.Title>
              </Alert.Content>
            </Alert>
          </div>
        )}
        {token && (
          <section className="p-4" aria-label="New API token">
            <Alert status="warning">
              <Alert.Indicator />
              <Alert.Content className="gap-2">
                <Alert.Title>Copy your token now</Alert.Title>
                <Alert.Description>
                  DataDeal only shows the full token once.
                </Alert.Description>
                <Input
                  aria-label="New API token"
                  className="w-full font-mono"
                  value={token}
                  readOnly
                />
              </Alert.Content>
            </Alert>
          </section>
        )}
      </AccountCard>
      {records.length ? (
        <AccountCard>
          {records.map((item) => (
            <AccountRow
              key={item.id}
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {item.label}
                  <Chip size="sm" variant="soft">
                    {item.scope}
                  </Chip>
                </span>
              }
              description={
                <>
                  Created <LocalDate value={item.createdAt} />
                  {item.lastUsedAt && (
                    <>
                      {" "}
                      · Last used <LocalDate value={item.lastUsedAt} />
                    </>
                  )}
                </>
              }
            >
              {item.revokedAt ? (
                <Chip size="sm" variant="soft" color="danger">
                  Revoked
                </Chip>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    isDisabled={busy}
                    aria-label={"Rotate " + item.label}
                    onPress={() => void update("PATCH", { id: item.id })}
                  >
                    Rotate
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={busy}
                    aria-label={"Revoke " + item.label}
                    onPress={() => void update("DELETE", { id: item.id })}
                  >
                    Revoke
                  </Button>
                </>
              )}
            </AccountRow>
          ))}
        </AccountCard>
      ) : (
        <AccountEmpty symbol="developer" title="No API tokens yet">
          Create a token above to start using the API.
        </AccountEmpty>
      )}
    </AccountSection>
  );
}
