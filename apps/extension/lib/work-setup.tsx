import { Button, Card, Chip } from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { scanPermissions } from "./permissions";

/**
 * Work mode's permissions, in the settings tab. The work page opens this
 * tab: a web page can't ask for extension permissions, and in a full tab the
 * browser's prompt isn't hidden behind the popup.
 */
export function WorkSetup() {
  const [granted, setGranted] = useState<boolean | null>(null);
  const [declined, setDeclined] = useState(false);
  const read = useCallback(
    () =>
      browser.permissions
        .contains(scanPermissions)
        .then(setGranted)
        .catch(() => setGranted(false)),
    [],
  );
  useEffect(() => {
    void read();
  }, [read]);
  if (granted === null) return null;
  return (
    <Card id="work" className="gap-3 p-5">
      <Card.Header className="gap-1">
        <Card.Title>Work mode</Card.Title>
        <Card.Description>
          {granted
            ? "Permissions granted. Go back to the work page on DataDeal to start work mode."
            : declined
              ? "Work mode can't start without this. Try again when you're ready."
              : "Work mode visits queued sites in a separate window. To measure them it needs to see network requests and cookies in that window."}
        </Card.Description>
      </Card.Header>
      <Card.Footer>
        {granted ? (
          <Chip color="success" variant="soft">
            Permissions granted
          </Chip>
        ) : (
          <Button
            onPress={() => {
              // Asked straight from the click: browsers require it.
              void browser.permissions
                .request(scanPermissions)
                .then((ok) => {
                  setDeclined(!ok);
                  return read();
                })
                .catch(() => setDeclined(true));
            }}
          >
            Grant permissions
          </Button>
        )}
      </Card.Footer>
    </Card>
  );
}
