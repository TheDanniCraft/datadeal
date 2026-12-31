"use client";

import { ErrorMessage } from "./error-message";

/** A page failed; the header and footer around it still work. */
export default function PageError(props: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage {...props} />;
}
