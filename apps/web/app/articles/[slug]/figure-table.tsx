"use client";

import { Meter, Table } from "@heroui/react";

/** "57 of 128", "27%", or a plain count when the table names its total. */
function share(cell: string, total?: number) {
  const [, value, of] = /^(\d+) of (\d+)$/.exec(cell) ?? [];
  if (value) return (100 * Number(value)) / Number(of);
  if (/^\d+%$/.test(cell)) return parseInt(cell, 10);
  if (total && /^\d+$/.test(cell)) return (100 * Number(cell)) / total;
}

/**
 * A small table of figures in an article: the first column names the row,
 * the others are numbers. One number column is emphasised: the first,
 * unless `emphasis` names another. When that column holds shares of a
 * whole, each row also draws its share as a bar.
 */
export function FigureTable({
  label,
  columns,
  rows,
  caption,
  emphasis = 1,
  total,
}: {
  label: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  caption?: string;
  /** The index of the emphasised column. */
  emphasis?: number;
  /** What the emphasised column's plain counts are counted out of. */
  total?: number;
}) {
  const shares = rows.map((row) => share(row[emphasis], total));
  const bars = shares.every((value) => value !== undefined);
  return (
    <figure className="my-8">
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
              {rows.map((row, rowIndex) => (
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
                      {index === 0 && bars && (
                        // The number is in the row; the bar only draws it.
                        <div aria-hidden="true" className="mt-2 min-w-32">
                          <Meter
                            aria-label={cell}
                            size="sm"
                            value={shares[rowIndex]}
                          >
                            <Meter.Track>
                              <Meter.Fill />
                            </Meter.Track>
                          </Meter>
                        </div>
                      )}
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
