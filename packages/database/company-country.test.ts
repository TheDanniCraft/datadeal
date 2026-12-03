import { describe, expect, it } from "vitest";
import { countryInText } from "./company-country";

describe("company country", () => {
  it("reads the VAT number first", () => {
    expect(
      countryInText(
        "Otto GmbH & Co. KGaA, Werner-Otto-Straße 1-7, 22179 Hamburg. USt-IdNr.: DE118590285",
      ),
    ).toEqual({ country: "DE", by: "vat" });
    expect(countryInText("VAT number: IE 6388047V")).toEqual({
      country: "IE",
      by: "vat",
    });
    expect(countryInText("ΑΦΜ … VAT: EL094019245")).toEqual({
      country: "GR",
      by: "vat",
    });
  });

  it("reads a country in an address, in several languages", () => {
    expect(
      countryInText(
        "Otto GmbH & Co. KGaA Werner-Otto-Straße 1-7 22179 Hamburg Deutschland",
      ),
    ).toEqual({ country: "DE", by: "address" });
    expect(
      countryInText("One Park Place, Upper Hatch Street, Dublin 2, Ireland"),
    ).toEqual({ country: "IE", by: "address" });
    expect(countryInText("12 rue de la Paix, 75002 Paris, France")).toEqual({
      country: "FR",
      by: "address",
    });
    expect(countryInText("Apple Inc., Cupertino, CA, USA")).toEqual({
      country: "US",
      by: "address",
    });
  });

  it("prefers the country after an address over a name elsewhere", () => {
    expect(
      countryInText(
        "Leitung: Malte Müller-Michaelis (mmm). Anschrift: Ericusspitze 1, 20457 Hamburg, Deutschland",
      ),
    ).toEqual({ country: "DE", by: "address" });
  });

  it("falls back to a postal code prefix", () => {
    expect(countryInText("Musterweg 1, A-1010 Wien")).toEqual({
      country: "AT",
      by: "postal",
    });
  });

  it("ignores words that only look like countries", () => {
    expect(
      countryInText("Contact Jordan or Chad in our Jersey office"),
    ).toBeNull();
    expect(countryInText("Write to us any time.")).toBeNull();
  });

  it("names Germany DE, never the old East German DD", () => {
    expect(
      countryInText("Musterstraße 1, 10115 Berlin, Germany")?.country,
    ).toBe("DE");
  });

  it("does not read the first name Dominique as Dominica", () => {
    expect(
      countryInText("Redaktion: Dominique Martin, Lena Vogel")?.country,
    ).not.toBe("DM");
  });
});
