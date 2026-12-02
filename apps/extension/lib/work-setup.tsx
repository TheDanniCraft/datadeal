import { Button, Card, Checkbox, Chip } from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { scanPermissions } from "./permissions";
import {
  hasWorkConsent,
  recordWorkConsent,
  workDisclosure,
} from "./work-consent";

/**
 * Work mode's consent and permissions, in the settings tab. The work page
 * opens this tab: a web page can't ask for extension permissions, and in a
 * full tab the browser's prompt isn't hidden behind the popup. The person
 * reads what work mode does and agrees here, in the extension, before the
 * browser asks for the permissions.
 */
export function WorkSetup() {
  const [state, setState] = useState<{
    consent: boolean;
    granted: boolean;
  } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [declined, setDeclined] = useState(false);
  const read = useCallback(async () => {
    const [consent, granted] = await Promise.all([
      hasWorkConsent(),
      browser.permissions.contains(scanPermissions).catch(() => false),
    ]);
    setState({ consent, granted });
  }, []);
  useEffect(() => {
    void read();
  }, [read]);
  if (!state) return null;
  const ready = state.consent && state.granted;
  return (
    <Card id="work" className="gap-3 p-5">
      <Card.Header className="gap-1">
        <Card.Title>Work mode</Card.Title>
        <Card.Description>
          {ready
            ? "You're set up. Go back to the work page on DataDeal to start work mode."
            : declined
              ? "Work mode can't start without these permissions. Try again when you're ready."
              : "Help DataDeal measure websites from a real browser. Read what work mode does before you turn it on."}
        </Card.Description>
      </Card.Header>
      {!ready && (
        <Card.Content className="gap-3">
          <p className="text-sm font-medium">
            While work mode is on, DataDeal:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            {workDisclosure.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {!state.consent && (
            <Checkbox isSelected={agreed} onChange={setAgreed}>
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                I understand and agree to turn on work mode
              </Checkbox.Content>
            </Checkbox>
          )}
        </Card.Content>
      )}
      <Card.Footer>
        {ready ? (
          <Chip color="success" variant="soft">
            Ready for work mode
          </Chip>
        ) : (
          <Button
            isDisabled={!state.consent && !agreed}
            onPress={() => {
              // Asked straight from the click: browsers require it, so the
              // consent is stored alongside rather than awaited first.
              const asked = state.granted
                ? Promise.resolve(true)
                : browser.permissions.request(scanPermissions);
              void recordWorkConsent();
              void asked
                .then((ok) => {
                  setDeclined(!ok);
                  return read();
                })
                .catch(() => setDeclined(true));
            }}
          >
            {state.granted ? "Agree" : "Agree and allow"}
          </Button>
        )}
      </Card.Footer>
    </Card>
  );
}
