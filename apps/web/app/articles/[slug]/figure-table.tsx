"use client";

import { Table } from "@heroui/react";

/**
 * A small table of figures in an article: the first column names the row,
 * the others are numbers. One number column is emphasised: the first,
 * unless `emphasis` names another.
 */
export function FigureTable({
  label,
  columns,
  rows,
  caption,
  emphasis = 1,
}: {
  label: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  caption?: string;
  /** The index of the emphasised column. */
  emphasis?: number;
}) {
  return (
    <figure>
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label={label}>
            <Table.Header>
              {columns.map((column, index) => (
                <Table.Column
                  key={column}
                  isRowHeader={index === 0}
                  className={index ? "text-end" : undefined}
                >
                  {column}
                </Table.Column>
              ))}
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row[0]}>
                  {row.map((cell, index) => (
                    <Table.Cell
                      key={index}
                      className={
                        index === 0
                          ? undefined
                          : index === emphasis
                            ? "text-end font-semibold tabular-nums"
                            : "text-end text-muted tabular-nums"
                      }
                    >
                      {cell}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      {caption && (
        <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>
      )}
    </figure>
  );
}
