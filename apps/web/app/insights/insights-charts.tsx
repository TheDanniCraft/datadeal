"use client";

import { Table } from "@heroui/react";
import { KPI } from "@heroui-pro/react/kpi";
import { BarChart } from "@heroui-pro/react/bar-chart";
import { groupDot, groupTone } from "./group-tone";

export type InsightFigure = {
  title: string;
  value: number;
  /** "percent" values are shares from 0 to 1. */
  style?: "decimal" | "percent";
  note: string;
};

/** The headline figures of one group, as HeroUI KPI tiles. */
export function InsightFigures({ figures }: { figures: InsightFigure[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {figures.map((figure) => (
        <KPI key={figure.title}>
          <KPI.Header>
            {/* Two lines for every title in two columns, so the values line up. */}
            <KPI.Title className="line-clamp-2 max-lg:min-h-[2lh]">
              {figure.title}
            </KPI.Title>
          </KPI.Header>
          <KPI.Content>
            <div className="grid gap-0.5">
              <KPI.Value
                value={figure.value}
                style={figure.style ?? "decimal"}
                maximumFractionDigits={0}
              />
              <span className="text-sm text-muted">{figure.note}</span>
            </div>
          </KPI.Content>
        </KPI>
      ))}
    </div>
  );
}

export type FigureRow = {
  label: string;
  /** One value per group; null when a group has nothing to measure. */
  values: (number | null)[];
  unit: string;
  lowerIsBetter: boolean;
};

/** Two or three groups' figures head to head; the best value in green. */
export function GroupFigureTable({
  names,
  sites,
  rows,
}: {
  names: string[];
  sites: number[];
  rows: FigureRow[];
}) {
  return (
    <Table className="min-w-0">
      <Table.ScrollContainer>
        <Table.Content aria-label="The groups compared" className="w-full">
          <Table.Header>
            <Table.Column isRowHeader>Figure</Table.Column>
            {names.map((name, index) => (
              <Table.Column key={index} className="text-end">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${groupDot(index)}`}
                  />
                  <span className="max-w-40 truncate">{name}</span>
                </span>
                <span className="block text-xs font-normal text-muted">
                  {sites[index]} sites
                </span>
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body>
            {rows.map((row) => {
              const known = row.values.filter(
                (value): value is number => value !== null,
              );
              const best =
                known.length > 1 && new Set(known).size > 1
                  ? row.lowerIsBetter
                    ? Math.min(...known)
                    : Math.max(...known)
                  : null;
              return (
                <Table.Row key={row.label} id={row.label}>
                  <Table.Cell>{row.label}</Table.Cell>
                  {row.values.map((value, index) => (
                    <Table.Cell
                      key={index}
                      className={`text-end text-base font-semibold tabular-nums ${value !== null && value === best ? "text-success" : ""}`}
                    >
                      {value === null ? "–" : value}
                      <span className="text-xs font-normal text-muted">
                        {row.unit}
                      </span>
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}

/**
 * Sites per score band, one bar series per group. Several groups are shown
 * as shares of each group, so different sizes compare.
 */
export function ScoreChart({
  bands,
  names,
  unit,
}: {
  bands: Record<string, number | string>[];
  names: string[];
  unit?: string;
}) {
  return (
    <BarChart data={bands} height={240}>
      <BarChart.Grid vertical={false} />
      <BarChart.XAxis dataKey="band" tickMargin={8} />
      <BarChart.YAxis width={36} unit={unit} allowDecimals={false} />
      {names.map((name, index) => (
        <BarChart.Bar
          key={index}
          dataKey={"g" + index}
          name={name}
          fill={groupTone(index)}
          radius={[4, 4, 0, 0]}
        />
      ))}
      <BarChart.Tooltip content={<BarChart.TooltipContent />} />
    </BarChart>
  );
}
