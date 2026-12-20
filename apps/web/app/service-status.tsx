import { linkVariants } from "@heroui/styles";
import {
  fetchServiceStatus,
  statusPageUrl,
  type ServiceStatus as Status,
} from "../lib/service-status";

const dot: Record<Status["tone"], string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  accent: "bg-accent",
  muted: "bg-muted",
};

const statusLink = linkVariants().base({
  className:
    "inline-flex w-fit items-center gap-2 text-xs font-medium text-muted",
});

/** A dot and a line from the status page, linking to it. */
export async function ServiceStatus() {
  const status = await fetchServiceStatus();
  return <ServiceStatusLink status={status} />;
}

export function ServiceStatusLink({ status }: { status: Status }) {
  return (
    <a href={statusPageUrl} className={statusLink}>
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${dot[status.tone]}`}
      />
      {status.text}
    </a>
  );
}
