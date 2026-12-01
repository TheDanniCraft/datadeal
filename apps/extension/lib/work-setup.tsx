import { Alert, Button } from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { scanPermissions } from "./permissions";

/**
 * The Allow step for work mode. Shown only while someone is setting up work
 * mode (or running it without the permissions it needs); the browser asks
 * on this click.
 */
export function WorkSetup({ className }: { className?: string }) {
  const [needed, setNeeded] = useState(false);
  const [declined, setDeclined] = useState(false);
  const read = useCallback(
    () =>
      browser.runtime
        .sendMessage({ type: "datadeal-work-status" })
        .then((reply) =>
          setNeeded(
            Boolean(
              (reply as { needsPermissions?: boolean } | null)
                ?.needsPermissions,
            ),
          ),
        )
        .catch(() => {}),
    [],
  );
  useEffect(() => {
    void read();
  }, [read]);
  if (!needed) return null;
  return (
    <Alert status="accent" className={className}>
      <Alert.Indicator />
      <Alert.Content className="gap-1">
        <Alert.Title>Allow work mode</Alert.Title>
        <Alert.Description>
          {declined
            ? "Work mode can't start without this. Press Allow to try again."
            : "Work mode needs to see network requests and cookies in its scan window."}
        </Alert.Description>
        <Button
          size="sm"
          className="mt-2 justify-self-start"
          onPress={() => {
            // Asked straight from the click: browsers require it.
            void browser.permissions
              .request(scanPermissions)
              .then((granted) => {
                setDeclined(!granted);
                return read();
              })
              .catch(() => setDeclined(true));
          }}
        >
          Allow
        </Button>
      </Alert.Content>
    </Alert>
  );
}
