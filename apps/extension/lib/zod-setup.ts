import { config } from "zod";

// Extension pages forbid eval; without this zod probes for it once and the
// browser logs a Content-Security-Policy violation.
config({ jitless: true });
