import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { installFingerprintProbe } from "@datadeal/collector/fingerprint-probe";

// Registered only for the site under test while a scan visit runs, at
// document_start in the page's own world, so it wraps the fingerprinting
// APIs before any page script. It only counts calls; see the collector.
export default defineUnlistedScript(() => {
  installFingerprintProbe();
});
