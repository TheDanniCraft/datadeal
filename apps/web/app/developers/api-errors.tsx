"use client";

import { Table } from "@heroui/react";

const errors = [
  ["401 / 403", "Check the token and its scope."],
  [
    "402",
    "The account has too few points. The response names the points required.",
  ],
  [
    "409",
    "Check whether the key was used for another request or a scan is already running.",
  ],
  [
    "429",
    "Wait for the Retry-After interval. Each token allows up to 60 requests per minute.",
  ],
  [
    "503",
    "The operation is temporarily unavailable. Retry later using the same key.",
  ],
] as const;

/** The error statuses the developer API returns and what to do about each. */
export function ApiErrors() {
  return (
    <Table variant="secondary">
      <Table.ScrollContainer>
        <Table.Content aria-label="Error statuses" className="w-full">
          <Table.Header>
            <Table.Column isRowHeader className="w-28">
              Status
            </Table.Column>
            <Table.Column>What to do</Table.Column>
          </Table.Header>
          <Table.Body>
            {errors.map(([code, advice]) => (
              <Table.Row key={code} id={code}>
                <Table.Cell className="whitespace-nowrap tabular-nums">
                  {code}
                </Table.Cell>
                <Table.Cell className="whitespace-normal">{advice}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
