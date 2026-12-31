"use client";

import { useState } from "react";
import {
  Button,
  Input,
  Label,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { TryIt } from "./try-it";

type Wish = "access" | "ads" | "erase";
type Language = "en" | "de";
type Details = { company: string; name: string; account: string };

const wishes: Record<Wish, string> = {
  access: "See my data",
  ads: "Stop ads",
  erase: "Delete it",
};

/** The letter for each wish; the articles named are those of the GDPR. */
const letters: Record<Language, Record<Wish, (details: Details) => string>> = {
  en: {
    access: ({ company, name, account }) => `Subject: Access to my personal data

Dear ${company} team,

Under Article 15 GDPR, please tell me whether you process personal data about me. If you do, please send me a copy of it, and tell me:

- what you use it for,
- who has received it or will receive it,
- how long you keep it,
- where you got it from, if not from me.

You can find me under: ${account}

Please answer within one month (Article 12(3) GDPR). If you need something to confirm who I am, please tell me what exactly and why.

Kind regards
${name}`,
    ads: ({ company, name, account }) => `Subject: Objection to advertising

Dear ${company} team,

I object to the use of my personal data for direct marketing, including any profiling connected with it (Article 21(2) GDPR). I also withdraw any consent I have given to advertising.

You can find me under: ${account}

Please confirm within one month that you have stopped.

Kind regards
${name}`,
    erase: ({
      company,
      name,
      account,
    }) => `Subject: Deletion of my personal data

Dear ${company} team,

Under Article 17 GDPR, please delete the personal data you hold about me, and close my account if there is one. I withdraw any consent I have given.

You can find me under: ${account}

If you have to keep some of it by law, please tell me what, why and for how long. Please confirm the deletion within one month (Article 12(3) GDPR).

Kind regards
${name}`,
  },
  de: {
    access: ({
      company,
      name,
      account,
    }) => `Betreff: Auskunft über meine personenbezogenen Daten

Liebes Team von ${company},

bitte teilen Sie mir nach Artikel 15 DSGVO mit, ob Sie personenbezogene Daten über mich verarbeiten. Falls ja, schicken Sie mir bitte eine Kopie davon und teilen Sie mir mit:

- wofür Sie die Daten verwenden,
- wer sie erhalten hat oder noch erhält,
- wie lange Sie sie speichern,
- woher Sie sie haben, falls nicht von mir.

Sie finden mich unter: ${account}

Bitte antworten Sie innerhalb eines Monats (Artikel 12 Absatz 3 DSGVO). Falls Sie etwas brauchen, um meine Identität zu bestätigen, schreiben Sie mir bitte, was genau und warum.

Mit freundlichen Grüßen
${name}`,
    ads: ({ company, name, account }) => `Betreff: Widerspruch gegen Werbung

Liebes Team von ${company},

ich widerspreche der Verwendung meiner personenbezogenen Daten für Direktwerbung und das damit verbundene Profiling (Artikel 21 Absatz 2 DSGVO). Eine Einwilligung in Werbung widerrufe ich ebenfalls.

Sie finden mich unter: ${account}

Bitte bestätigen Sie mir innerhalb eines Monats, dass Sie das umgesetzt haben.

Mit freundlichen Grüßen
${name}`,
    erase: ({
      company,
      name,
      account,
    }) => `Betreff: Löschung meiner personenbezogenen Daten

Liebes Team von ${company},

bitte löschen Sie nach Artikel 17 DSGVO die personenbezogenen Daten, die Sie über mich gespeichert haben, und schließen Sie mein Konto, falls es eines gibt. Erteilte Einwilligungen widerrufe ich.

Sie finden mich unter: ${account}

Falls Sie einen Teil davon aufbewahren müssen, teilen Sie mir bitte mit, welche Daten das sind, warum und wie lange. Bitte bestätigen Sie die Löschung innerhalb eines Monats (Artikel 12 Absatz 3 DSGVO).

Mit freundlichen Grüßen
${name}`,
  },
};

/** What stands in the letter until a field is filled in. */
const blanks: Record<Language, Details> = {
  en: {
    company: "[company]",
    name: "[name]",
    account: "[email address or customer number]",
  },
  de: {
    company: "[Firma]",
    name: "[Name]",
    account: "[E-Mail-Adresse oder Kundennummer]",
  },
};

const fields = [
  ["company", "Company", "The Sock Shop"],
  ["name", "Your name", "Alex Example"],
  ["account", "How they know you", "Email address or customer number"],
] as const;

/** Writes a letter to a company from a wish and three details. */
export function LetterBuilder() {
  const [wish, setWish] = useState<Wish>("access");
  const [language, setLanguage] = useState<Language>("en");
  const [details, setDetails] = useState<Details>({
    company: "",
    name: "",
    account: "",
  });
  const [copied, setCopied] = useState<"yes" | "failed">();
  const text = letters[language][wish]({
    company: details.company.trim() || blanks[language].company,
    name: details.name.trim() || blanks[language].name,
    account: details.account.trim() || blanks[language].account,
  });
  return (
    <TryIt
      title="Write your letter"
      intro="Choose what you want and fill in three fields. The text is put together in your browser, and nothing you type leaves this page."
    >
      <div className="flex flex-wrap gap-3">
        <ToggleButtonGroup
          aria-label="What you want"
          selectionMode="single"
          disallowEmptySelection
          size="sm"
          className="flex-wrap"
          selectedKeys={[wish]}
          onSelectionChange={(keys) => {
            setWish([...keys][0] as Wish);
            setCopied(undefined);
          }}
        >
          {(Object.keys(wishes) as Wish[]).map((id) => (
            <ToggleButton key={id} id={id}>
              {wishes[id]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <ToggleButtonGroup
          aria-label="Language of the letter"
          selectionMode="single"
          disallowEmptySelection
          size="sm"
          selectedKeys={[language]}
          onSelectionChange={(keys) => {
            setLanguage([...keys][0] as Language);
            setCopied(undefined);
          }}
        >
          <ToggleButton id="en">English</ToggleButton>
          <ToggleButton id="de">Deutsch</ToggleButton>
        </ToggleButtonGroup>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {fields.map(([key, label, example]) => (
          <TextField
            key={key}
            fullWidth
            variant="secondary"
            autoComplete="off"
            value={details[key]}
            onChange={(value) => {
              setDetails({ ...details, [key]: value });
              setCopied(undefined);
            }}
          >
            <Label>{label}</Label>
            <Input placeholder={example} />
          </TextField>
        ))}
      </div>
      <div
        lang={language}
        className="rounded-2xl border border-border bg-background p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap sm:p-5"
      >
        {text}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          onPress={() =>
            navigator.clipboard.writeText(text).then(
              () => setCopied("yes"),
              () => setCopied("failed"),
            )
          }
        >
          Copy the letter
        </Button>
        <p aria-live="polite" className="text-sm! text-muted">
          {copied === "yes"
            ? "Copied. Paste it into a mail to the company."
            : copied === "failed"
              ? "Your browser didn’t allow it. Select the text and copy it yourself."
              : ""}
        </p>
      </div>
    </TryIt>
  );
}
