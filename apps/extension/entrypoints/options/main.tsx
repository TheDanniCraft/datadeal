import "../../lib/zod-setup";
import {
  Alert,
  Button,
  Card,
  Description,
  Form,
  Input,
  Label,
  Switch,
  TextField,
} from "@heroui/react";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { exactReminderSites, reminderSite } from "../../lib/reminder-site";
import "./style.css";

type Site = NonNullable<ReturnType<typeof reminderSite>>;

/** Sites where the score shows beside sign-in, registration and checkout forms. */
async function reminderSites() {
  const { origins = [] } = await browser.permissions.getAll();
  const sites = exactReminderSites(origins);
  const preferences = await browser.storage.local.get(
    sites.map((site) => site.preference),
  );
  return sites.filter((site) => preferences[site.preference] === true);
}

function sync() {
  return browser.runtime
    .sendMessage({ type: "sync-form-reminders" })
    .catch(() => false);
}

function FormReminders() {
  const [sites, setSites] = useState<Site[]>([]);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const reload = () => reminderSites().then(setSites);
  useEffect(() => {
    void reload().catch(() => {});
  }, []);

  async function turnOff(site: Site) {
    setBusy(true);
    setNotice("");
    try {
      await browser.storage.local.remove(site.preference);
      await browser.permissions.remove({ origins: [site.pattern] });
      await sync();
      await reload();
    } catch {
      setNotice("Couldn't turn it off. Check the extension's site access.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOn() {
    const value = address.trim();
    const site = reminderSite(
      /^https?:\/\//i.test(value) ? value : "https://" + value + "/",
    );
    if (!site) {
      setNotice("Enter a website address, for example shop.example.com.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      // Saved first: the browser's permission prompt can take focus.
      await browser.storage.local.set({ [site.preference]: true });
      const granted = await browser.permissions.request({
        origins: [site.pattern],
      });
      if (!granted) {
        await browser.storage.local.remove(site.preference);
        setNotice("Site access was declined.");
        return;
      }
      await sync();
      setAddress("");
      await reload();
    } catch {
      await browser.storage.local.remove(site.preference).catch(() => {});
      setNotice("Couldn't turn it on. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="gap-4 p-5">
      <Card.Header className="gap-1">
        <Card.Title>Score beside sign-in forms</Card.Title>
        <Card.Description>
          On the sites you choose, DataDeal shows the site&rsquo;s score next to
          sign-in, registration and checkout forms. It needs access to each of
          these sites, so it is off everywhere until you add one.
        </Card.Description>
      </Card.Header>
      <Card.Content className="grid gap-3">
        {sites.map((site) => (
          <Switch
            key={site.host}
            isSelected
            isDisabled={busy}
            onChange={() => void turnOff(site)}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label className="wrap-anywhere">{site.host}</Label>
            </Switch.Content>
          </Switch>
        ))}
        <Form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void turnOn();
          }}
        >
          <TextField
            className="min-w-56 flex-1"
            value={address}
            onChange={setAddress}
            isDisabled={busy}
          >
            <Label>Add a site</Label>
            <Input placeholder="shop.example.com" />
            <Description>Only this exact address, over HTTPS.</Description>
          </TextField>
          <Button type="submit" isDisabled={busy || !address.trim()}>
            Turn on
          </Button>
        </Form>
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
