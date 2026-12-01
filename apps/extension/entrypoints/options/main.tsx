import "../../lib/zod-setup";
import {
  Alert,
  Button,
  Card,
  Description,
  Form,
  InputGroup,
  Label,
  Separator,
  Switch,
  TextField,
} from "@heroui/react";
import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import {
  allSites,
  formScoreKey,
  formScoreSkipKey,
  readSkipList,
  skipHost,
} from "../../lib/reminder-site";
import { WorkSetup } from "../../lib/work-setup";
import "./style.css";

async function formScoreState() {
  const [stored, granted] = await Promise.all([
    browser.storage.local.get([formScoreKey, formScoreSkipKey]),
    browser.permissions.contains(allSites),
  ]);
  return {
    on: stored[formScoreKey] === true && granted,
    skipped: readSkipList(stored[formScoreSkipKey]),
  };
}

function sync() {
  return browser.runtime
    .sendMessage({ type: "sync-form-reminders" })
    .catch(() => false);
}

/** Work mode uses the same site access, so it keeps it while running. */
async function workModeOn() {
  const reply = (await browser.runtime
    .sendMessage({ type: "datadeal-work-status" })
    .catch(() => null)) as { work?: { on?: boolean } } | null;
  return Boolean(reply?.work?.on);
}

function FormReminders() {
  const [on, setOn] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const reload = useCallback(
    () =>
      formScoreState()
        .then((state) => {
          setOn(state.on);
          setSkipped(state.skipped);
        })
        .catch(() => {}),
    [],
  );
  useEffect(() => {
    void reload();
    // Site access can also change from the browser's own settings.
    const changed = () => void reload();
    browser.storage.onChanged.addListener(changed);
    browser.permissions.onAdded.addListener(changed);
    browser.permissions.onRemoved.addListener(changed);
    return () => {
      browser.storage.onChanged.removeListener(changed);
      browser.permissions.onAdded.removeListener(changed);
      browser.permissions.onRemoved.removeListener(changed);
    };
  }, [reload]);

  function turnOn() {
    setNotice("");
    // Asked straight from the click: browsers require it.
    const asked = browser.permissions.request(allSites);
    setBusy(true);
    void (async () => {
      try {
        await browser.storage.local.set({ [formScoreKey]: true });
        if (!(await asked)) {
          await browser.storage.local.remove(formScoreKey);
          setNotice("Site access was declined, so scores stay off.");
          return;
        }
        await sync();
      } catch {
        await browser.storage.local.remove(formScoreKey).catch(() => {});
        setNotice("Couldn't turn it on. Try again.");
      } finally {
        await reload();
        setBusy(false);
      }
    })();
  }

  async function turnOff() {
    setBusy(true);
    setNotice("");
    try {
      await browser.storage.local.remove(formScoreKey);
      if (!(await workModeOn())) await browser.permissions.remove(allSites);
      await sync();
    } catch {
      setNotice("Couldn't turn it off. Check the extension's site access.");
    } finally {
      await reload();
      setBusy(false);
    }
  }

  async function saveSkipped(next: string[]) {
    await browser.storage.local.set({ [formScoreSkipKey]: next });
    setSkipped(next);
    await sync();
  }

  async function skip() {
    const host = skipHost(address);
    if (!host) {
      setNotice("Enter a website address, for example shop.example.com.");
      return;
    }
    setNotice("");
    setAddress("");
    if (!skipped.includes(host))
      await saveSkipped([...skipped, host].sort()).catch(() =>
        setNotice("Couldn't save that. Try again."),
      );
  }

  return (
    <Card className="gap-4 p-5">
      <Card.Header className="gap-1">
        <Card.Title>Score beside sign-in forms</Card.Title>
        <Card.Description>
          DataDeal can show a site&rsquo;s score next to its sign-in,
          registration and checkout forms. Forms are found on your device. Each
          site with a sign-in form is looked up by its domain, like example.com.
          The page address and anything you type stay in your browser.
        </Card.Description>
      </Card.Header>
      <Card.Content className="grid gap-4">
        <Switch
          isSelected={on}
          isDisabled={busy}
          onChange={(selected) => (selected ? turnOn() : void turnOff())}
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <div className="flex flex-col gap-0.5">
              <Label>Show scores on all sites</Label>
              <Description>
                Your browser asks once for access to all sites.
              </Description>
            </div>
          </Switch.Content>
        </Switch>
        {on && (
          <>
            <Separator />
            <section className="grid gap-3" aria-labelledby="skip-title">
              <h2 id="skip-title" className="text-sm font-semibold">
                Skip these sites
              </h2>
              {skipped.length ? (
                <ul className="grid gap-1">
                  {skipped.map((host) => (
                    <li
                      key={host}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-sm wrap-anywhere">{host}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Stop skipping ${host}`}
                        onPress={() =>
                          void saveSkipped(
                            skipped.filter((item) => item !== host),
                          ).catch(() =>
                            setNotice("Couldn't save that. Try again."),
                          )
                        }
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-(--popup-muted)">
                  No sites skipped.
                </p>
              )}
              <Form
                onSubmit={(event) => {
                  event.preventDefault();
                  void skip();
                }}
              >
                <TextField
                  fullWidth
                  value={address}
                  onChange={setAddress}
                  isDisabled={busy}
                >
                  <Label>Add a site to skip</Label>
                  <InputGroup fullWidth>
                    <InputGroup.Input placeholder="shop.example.com" />
                    <InputGroup.Suffix className="pe-1">
                      <Button
                        type="submit"
                        size="sm"
                        isDisabled={busy || !address.trim()}
                      >
                        Skip
                      </Button>
                    </InputGroup.Suffix>
                  </InputGroup>
                  <Description>Its subdomains are skipped too.</Description>
                </TextField>
              </Form>
            </section>
          </>
        )}
        {notice && (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{notice}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
      </Card.Content>
    </Card>
  );
}

function Settings() {
  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-4 py-10">
      <header className="flex items-center gap-3">
        <img src="/icon/48.png" alt="" width={32} height={32} />
        <h1 className="text-2xl font-semibold tracking-tight">
          DataDeal settings
        </h1>
      </header>
      <WorkSetup />
      <FormReminders />
    </main>
  );
}

const themePreference = window.matchMedia("(prefers-color-scheme: dark)");
function applySystemTheme() {
  const root = document.documentElement;
  root.classList.toggle("dark", themePreference.matches);
  root.dataset.theme = themePreference.matches ? "mouve-dark" : "mouve-light";
}
applySystemTheme();
themePreference.addEventListener("change", applySystemTheme);

createRoot(document.getElementById("root")!).render(<Settings />);
