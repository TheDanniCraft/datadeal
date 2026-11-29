import type { Rating } from "./popup-rating";

/** Solid tile colors that keep a white number readable at toolbar size. */
export const tileColors: Record<Rating["grade"], string> = {
  Excellent: "#16a34a",
  Good: "#0d9488",
  Mixed: "#d4a20c",
  Concerning: "#ea6a0c",
  Poor: "#dc2626",
  Critical: "#9f1239",
};

/** The toolbar icon as a rounded tile in the grade's color with the score. */
export function scoreIcon(rating: Rating) {
  const draw = (size: number) => {
    // Firefox's background page has a DOM; Chrome's service worker does not.
    const canvas =
      typeof document === "undefined"
        ? new OffscreenCanvas(size, size)
        : Object.assign(document.createElement("canvas"), {
            width: size,
            height: size,
          });
    const context = canvas.getContext("2d") as
      CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    const radius = size * 0.22;
    context.fillStyle = tileColors[rating.grade];
    context.beginPath();
    context.moveTo(radius, 0);
    context.arcTo(size, 0, size, size, radius);
    context.arcTo(size, size, 0, size, radius);
    context.arcTo(0, size, 0, 0, radius);
    context.arcTo(0, 0, size, 0, radius);
    context.closePath();
    context.fill();
    const text = String(rating.score);
    const scale = text.length >= 3 ? 0.5 : 0.68;
    context.fillStyle = "#ffffff";
    context.font = `700 ${Math.round(size * scale)}px Inter, system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, size / 2, size / 2 + size * 0.04);
    return context.getImageData(0, 0, size, size);
  };
  return { 16: draw(16), 32: draw(32) };
}
