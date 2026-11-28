import { basename } from "node:path";
import { mailer } from "@datadeal/database";

/** The local outbox file name, when sign-in links are written to one. */
export function localOutboxName() {
  const transport = mailer();
  return transport?.transport === "local"
    ? basename(transport.file)
    : undefined;
}
