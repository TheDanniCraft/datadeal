"use client";

import { Button, Spinner, toast } from "@heroui/react";
import { useState } from "react";
import { ReportIcon } from "./report-icon";

/** Downloads the full report of this scan as a PDF. Shown to Pro only. */
export function PdfDownload({
  host,
  scanId,
}: {
  host: string;
  scanId: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      isIconOnly
      size="sm"
      variant="ghost"
      className="[&_svg]:size-4"
      aria-label={"Download the " + host + " report as PDF"}
      isPending={busy}
      onPress={async () => {
        setBusy(true);
        try {
          const response = await fetch(
            `/api/v1/domains/${host}/pdf?scan=${scanId}`,
          );
          if (!response.ok) {
            const { error } = await response.json().catch(() => ({}));
            toast.danger(error ?? "The PDF could not be created");
            return;
          }
          const name =
            response.headers
              .get("Content-Disposition")
              ?.match(/filename="([^"]+)"/)?.[1] ?? `datadeal-${host}.pdf`;
          const url = URL.createObjectURL(await response.blob());
          const link = document.createElement("a");
          link.href = url;
          link.download = name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } catch {
          toast.danger("Could not reach DataDeal");
        } finally {
          setBusy(false);
        }
      }}
    >
      {({ isPending }) =>
        isPending ? (
          <Spinner color="current" size="sm" />
        ) : (
          <ReportIcon name="download" />
        )
      }
    </Button>
  );
}
