import { describe, expect, it } from "vitest";
import {
  acceptAllName,
  knownConsentControls,
  knownConsentRoots,
  otherConsentControl,
  rejectName,
  shortAcceptAllName,
  shortRejectName,
} from "./consent";
import { settingsName } from "./consent-banner";

describe("consent controls", () => {
  it("recognises the reject button next to a short Accept all", () => {
    for (const label of [
      "Reject Optional Cookies",
      "Optionale Cookies ablehnen",
      "Alle ablehnen",
      "Einstellungen",
      "Manage preferences",
    ])
      expect(otherConsentControl.test(label), label).toBe(true);
  });

  it("does not take ordinary page buttons for banner controls", () => {
    for (const label of ["Open menu", "Log in", "Alle akzeptieren", "Share"])
      expect(otherConsentControl.test(label), label).toBe(false);
  });

  it("matches Reddit's banner in English and German", () => {
    expect(shortAcceptAllName.test("Accept All")).toBe(true);
    expect(shortAcceptAllName.test("Alle akzeptieren")).toBe(true);
    expect(rejectName.test("Reject Optional Cookies")).toBe(true);
    expect(rejectName.test("Optionale Cookies ablehnen")).toBe(true);
  });

  it("matches further ways to accept everything on offer", () => {
    for (const label of ["Alle Cookies zulassen", "Accept analytics cookies"])
      expect(acceptAllName.test(label), label).toBe(true);
    expect(shortAcceptAllName.test("Alle zulassen")).toBe(true);
    for (const label of ["Nur notwendige zulassen", "Accept essential cookies"])
      expect(
        acceptAllName.test(label) || shortAcceptAllName.test(label),
        label,
      ).toBe(false);
  });

  it("handles Google Funding Choices in English and German", () => {
    const selectors = (list: string) => list.split(/,\s*/);
    expect(selectors(knownConsentControls.accepted)).toContain(
      ".fc-consent-root .fc-cta-consent",
    );
    expect(selectors(knownConsentControls.rejected)).toContain(
      ".fc-consent-root .fc-cta-do-not-consent",
    );
    expect(knownConsentRoots).toBe(".fc-consent-root");
    for (const label of ["Consent", "Einwilligen"])
      expect(shortAcceptAllName.test(label), label).toBe(true);
    for (const label of ["Do not consent", "Nicht einwilligen"]) {
      expect(shortRejectName.test(label), label).toBe(true);
      // Paired with the accept button when the dialog is a plain panel.
      expect(otherConsentControl.test(label), label).toBe(true);
      // "Do not consent" is a refusal, never the accept button.
      expect(shortAcceptAllName.test(label), label).toBe(false);
    }
    for (const label of ["Manage options", "Optionen verwalten"]) {
      expect(otherConsentControl.test(label), label).toBe(true);
      expect(settingsName.test(label), label).toBe(true);
    }
  });
});
