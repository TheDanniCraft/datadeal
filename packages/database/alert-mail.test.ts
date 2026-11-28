import { describe, expect, it, vi } from "vitest";
import { siteProfiles } from "@datadeal/config";
import { alertMailer, alertMessage } from "./alert-mail";

describe("alert mail", () => {
  it("names the site and the change, and links the scan and the Library", () => {
    const mail = alertMessage(
      "https://datadeal.example",
      {
        scan_id: "0b6d2c3e-0000-4000-8000-000000000001",
        domain: "bild.de",
        document_count: 2,
        score_before: 41,
        score_after: 36,
      },
      "reader@example.test",
    );
    expect(mail.subject).toBe("bild.de changed: score 41 → 36");
    expect(mail.text).toContain("Score: 41 → 36");
    expect(mail.text).toContain("2 privacy documents changed");
    expect(mail.text).toContain(
      "https://datadeal.example/report/bild.de?scan=0b6d2c3e-0000-4000-8000-000000000001#history",
    );
    expect(mail.text).toContain("https://datadeal.example/account/library");
    expect(mail.html).toContain('<a href="https://datadeal.example/report/');
  });

  it("uses the configured mail transport and skips sending without one", async () => {
    const production = siteProfiles.production;
    const development = siteProfiles.development;
    // useSend needs its API key and an HTTPS origin.
    expect(alertMailer({}, production, "https://datadeal.app")).toBeNull();
    expect(
      alertMailer({ USESEND_API_KEY: "k" }, production, "http://datadeal.app"),
    ).toBeNull();
    const usesend = alertMailer(
      { USESEND_API_KEY: "test-key" },
      production,
      "https://datadeal.app",
    );
    expect(usesend?.origin).toBe("https://datadeal.app");
    const post = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", post);
    try {
      await usesend!.send({
        to: "reader@example.test",
        subject: "Subject",
        text: "Text",
        html: "<p>Text</p>",
      });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "https://newsletter.cloud.thedannicraft.de/api/v1/emails",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-key",
          "Content-Type": "application/json",
        },
      }),
    );
    expect(
      JSON.parse(
        (post.mock.calls[0] as unknown as [string, RequestInit])[1]
          .body as string,
      ),
    ).toEqual({
      to: "reader@example.test",
      from: "DataDeal <noreply@datadeal.app>",
      subject: "Subject",
      html: "<p>Text</p>",
      text: "Text",
    });
    // The local outbox works only in development on this computer.
    expect(alertMailer({}, development, "https://datadeal.example")).toBeNull();
    expect(
      alertMailer(
        { DATADEAL_LOCAL_MAIL_FILE: "outbox.txt" },
        development,
        "http://localhost:3000",
      )?.origin,
    ).toBe("http://localhost:3000");
    expect(
      alertMailer(
        {},
        { ...production, mail: { ...production.mail, transport: "local" } },
        "http://localhost:3000",
      ),
    ).toBeNull();
  });
});
