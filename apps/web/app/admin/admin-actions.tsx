"use client";

import {
  Button,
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
import { useRouter } from "next/navigation";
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

function detailText(details: unknown) {
  if (details == null) return "";
  if (typeof details !== "object") return String(details);
  return Object.entries(details as Record<string, unknown>)
    .filter(([, value]) => value != null)
    .map(
      ([key, value]) =>
        key +
        ": " +
        (typeof value === "string" ? value : JSON.stringify(value)),
    )
    .join(", ");
}

/** The moderation log as a table, newest first. */
export function ModerationLogTable({ entries }: { entries: LogEntry[] }) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label="Moderation log" className="min-w-[720px]">
          <Table.Header>
            <Table.Column isRowHeader>Time</Table.Column>
            <Table.Column>Actor</Table.Column>
            <Table.Column>Action</Table.Column>
            <Table.Column>Target</Table.Column>
            <Table.Column>Details</Table.Column>
            <Table.Column>Hash</Table.Column>
          </Table.Header>
          <Table.Body items={entries}>
            {(entry) => (
              <Table.Row id={entry.seq}>
                <Table.Cell>
                  <LocalDate
                    value={entry.at}
                    options={{ dateStyle: "medium", timeStyle: "short" }}
                  />
                </Table.Cell>
                <Table.Cell>{entry.actor ?? "System"}</Table.Cell>
                <Table.Cell>{entry.action.replaceAll("_", " ")}</Table.Cell>
                <Table.Cell className="font-mono text-xs">
                  {entry.target}
                </Table.Cell>
                <Table.Cell className="text-sm text-muted">
                  {detailText(entry.details)}
                </Table.Cell>
                <Table.Cell className="font-mono text-xs">
                  <abbr title={entry.hash} className="no-underline">
                    {entry.hash.slice(0, 10)}
                  </abbr>
                </Table.Cell>
              </Table.Row>
            )}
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
