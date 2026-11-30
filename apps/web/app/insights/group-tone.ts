/**
 * Each compared group's colour, from the HeroUI theme: the accent, then
 * warning, then success. The same name drives HeroUI's `color` props, the
 * Tailwind dot class and the chart fill, so every view agrees.
 */
const colors = ["accent", "warning", "success"] as const;
export type GroupColor = (typeof colors)[number];

export const groupColor = (index: number): GroupColor =>
  colors[index % colors.length];

/** The theme variable, for charts and the map, which take a colour value. */
export const groupTone = (index: number) => `var(--${groupColor(index)})`;

/** A Tailwind background class for a small colour dot. */
const dots: Record<GroupColor, string> = {
  accent: "bg-accent",
  warning: "bg-warning",
  success: "bg-success",
};
export const groupDot = (index: number) => dots[groupColor(index)];
