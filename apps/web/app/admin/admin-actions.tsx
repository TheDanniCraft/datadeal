"use client";

import {
  Button,
  Chip,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  Table,
  TextArea,
  TextField,
  toast,
} from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { linkVariants } from "@heroui/styles";
import { useState } from "react";
import { LocalDate } from "../../lib/local-date";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";

async function post(endpoint: string, body: unknown) {
  try {
    const response = await fetch("/api/v1/admin/" + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return true;
    const error = await response.json().catch(() => null);
    toast.danger(error?.error ?? "That didn't work. Try again.");
  } catch {
    toast.danger("Could not reach DataDeal. Try again.");
  }
  return false;
}

/** One moderation action that needs no further input. */
export function AdminAction({
  endpoint,
  body,
  label,
  done,
  variant = "secondary",
}: {
  endpoint: string;
  body: unknown;
  label: string;
  done: string;
  variant?: Variant;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant={variant}
      isPending={busy}
      onPress={async () => {
        setBusy(true);
        if (await post(endpoint, body)) {
          toast.success(done);
          router.refresh();
        }
        setBusy(false);
      }}
    >
      {label}
    </Button>
  );
}

/** A destructive action, confirmed in a dialog that asks for the reason. */
export function ReasonAction({
  endpoint,
  body,
  label,
  title,
  description,
  confirm,
  done,
}: {
  endpoint: string;
  body: Record<string, unknown>;
  label: string;
  title: string;
  description: string;
  confirm: string;
  done: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal>
      <Button size="sm" variant="danger" onPress={() => setOpen(true)}>
        {label}
      </Button>
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{title}</Modal.Heading>
            </Modal.Header>
            <Form
              className="contents"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!reason.trim()) return;
                setBusy(true);
                if (await post(endpoint, { ...body, reason: reason.trim() })) {
                  toast.success(done);
                  setOpen(false);
                  setReason("");
                  router.refresh();
                }
                setBusy(false);
              }}
            >
              <Modal.Body className="grid gap-4">
                <p className="text-sm text-muted">{description}</p>
                <TextField
                  name="reason"
                  isRequired
                  value={reason}
                  onChange={setReason}
                  validate={(value) =>
                    value.trim() ? null : "Give a reason for the log."
                  }
                >
                  <Label>Reason</Label>
                  <TextArea maxLength={500} placeholder="Kept in the log" />
                  <FieldError />
                </TextField>
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="secondary">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  isPending={busy}
                  isDisabled={!reason.trim()}
                >
                  {confirm}
                </Button>
              </Modal.Footer>
            </Form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

/** Grant or change a role by email. */
export function RoleForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<"moderator" | "admin">("moderator");
  return (
    <Form
      className="flex flex-wrap items-end gap-3 p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const email = String(new FormData(form).get("email") ?? "").trim();
        setBusy(true);
        if (await post("roles", { email, role })) {
          toast.success(email + " is now " + role);
          form.reset();
          router.refresh();
        }
        setBusy(false);
      }}
    >
      <TextField
        name="email"
        type="email"
        isRequired
        className="min-w-56 flex-1"
      >
        <Label>Email</Label>
        <Input placeholder="name@example.com" />
        <FieldError />
      </TextField>
      <Select
        className="w-40"
        value={role}
        onChange={(value) => setRole(value as "moderator" | "admin")}
      >
        <Label>Role</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id="moderator" textValue="Moderator">
              Moderator
              <ListBox.ItemIndicator />
            </ListBox.Item>
            <ListBox.Item id="admin" textValue="Admin">
              Admin
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
      <Button type="submit" isPending={busy}>
        Grant role
      </Button>
    </Form>
  );
}

export type LogEntry = {
  seq: number;
  at: string;
  actor: string | null;
  action: string;
  target: string;
  details: unknown;
  hash: string;
};

const actionLabels: Record<
  string,
  { label: string; color: "default" | "success" | "warning" | "danger" }
> = {
  grant_role: { label: "Role granted", color: "default" },
  remove_role: { label: "Role removed", color: "warning" },
  uphold_flag: { label: "Flag upheld", color: "success" },
  reject_flag: { label: "Flag rejected", color: "default" },
  confirm_report: { label: "Report confirmed", color: "success" },
  keep_rechecking: { label: "Kept re-checking", color: "default" },
  withdraw_report: { label: "Report withdrawn", color: "danger" },
  ban: { label: "Banned", color: "danger" },
  unban: { label: "Ban lifted", color: "default" },
  reset_trust: { label: "Trust reset", color: "default" },
  rescan: { label: "Rescan", color: "default" },
  fix_scan_problem: { label: "Problem fixed", color: "success" },
  dismiss_scan_problem: { label: "Problem dismissed", color: "default" },
};

const targetKinds: Record<string, string> = {
  user: "Account",
  device: "Device",
  flag: "Flag",
  scan: "Scan",
};

function ReportLink({ domain }: { domain: string }) {
  return (
    <Link
      className={linkVariants().base()}
      href={"/report/" + encodeURIComponent(domain)}
    >
      {domain}
    </Link>
  );
}

/** What an entry acted on: a report link, or the kind of record and a short id. */
function LogTarget({ target, details }: { target: string; details: Details }) {
  const [kind, id = ""] = target.split(/:(.*)/);
  if (kind === "domain") return <ReportLink domain={id} />;
  if (kind === "scan" && typeof details.domain === "string")
    return <ReportLink domain={details.domain} />;
  return (
    <span title={id}>
      {targetKinds[kind] ?? kind}{" "}
      <span className="font-mono text-xs text-muted">{id.slice(0, 8)}</span>
    </span>
  );
}

type Details = Record<string, unknown>;

/** The entry's details as short lines, skipping what the target already shows. */
function LogDetails({ details }: { details: Details }) {
  const lines: string[] = [];
  if ("role" in details)
    lines.push(
      details.role === "admin"
        ? "Role: Admin"
        : details.role === "moderator"
          ? "Role: Moderator"
          : "No role",
    );
  if (typeof details.undone === "number")
    lines.push(
      details.undone +
        (details.undone === 1 ? " result undone" : " results undone"),
    );
  if (typeof details.scanId === "string")
    lines.push("Scan " + details.scanId.slice(0, 8));
  return (
    <>
      {typeof details.reason === "string" && (
        <span className="block min-w-48">{details.reason}</span>
      )}
      {lines.map((line) => (
        <span key={line} className="block whitespace-nowrap">
          {line}
        </span>
      ))}
    </>
  );
}

/** The moderation log as a table, newest first. */
export function ModerationLogTable({ entries }: { entries: LogEntry[] }) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content
          aria-label="Moderation log"
          className="min-w-[680px] wrap-normal"
        >
          <Table.Header>
            <Table.Column isRowHeader>Time</Table.Column>
            <Table.Column>Action</Table.Column>
            <Table.Column>Target</Table.Column>
            <Table.Column>Details</Table.Column>
            <Table.Column>By</Table.Column>
            <Table.Column>Hash</Table.Column>
          </Table.Header>
          <Table.Body items={entries}>
            {(entry) => {
              const action = actionLabels[entry.action];
              const details =
                entry.details && typeof entry.details === "object"
                  ? (entry.details as Details)
                  : {};
              return (
                <Table.Row id={entry.seq}>
                  <Table.Cell className="whitespace-nowrap">
                    <LocalDate
                      value={entry.at}
                      options={{
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }}
                    />
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    <Chip size="sm" variant="soft" color={action?.color}>
                      {action?.label ?? entry.action.replaceAll("_", " ")}
                    </Chip>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    <LogTarget target={entry.target} details={details} />
                  </Table.Cell>
                  <Table.Cell className="text-sm text-muted">
                    <LogDetails details={details} />
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className="block max-w-32 truncate"
                      title={entry.actor ?? undefined}
                    >
                      {entry.actor ?? "System"}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs whitespace-nowrap">
                    <abbr title={entry.hash} className="no-underline">
                      {entry.hash.slice(0, 8)}
                    </abbr>
                  </Table.Cell>
                </Table.Row>
              );
            }}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}

/** Copies a ready-made brief for an AI coding agent to the clipboard. */
export function CopyBrief({ brief }: { brief: string }) {
  return (
    <Button
      size="sm"
      variant="outline"
      onPress={async () => {
        try {
          await navigator.clipboard.writeText(brief);
          toast.success("Brief copied. Paste it into Claude Code.");
        } catch {
          toast.danger("Couldn't copy. Select the text and copy it instead.");
        }
      }}
    >
      Copy brief for AI
    </Button>
  );
}
