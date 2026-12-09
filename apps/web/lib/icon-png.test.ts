import { inflateSync } from "node:zlib";
import { expect, test } from "vitest";
import { drawableIcon } from "./icon-png";

/** An ICO file holding one image. */
function ico(data: Buffer, side: number, bits: number) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.set([side, side], 6);
  head.writeUInt16LE(bits, 12);
  head.writeUInt32LE(data.length, 14);
  head.writeUInt32LE(22, 18);
  const file = Buffer.concat([head, data]);
  return "data:image/x-icon;base64," + file.toString("base64");
}

function bitmap(side: number, bits: number, body: number[]) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(side, 4);
  header.writeInt32LE(side * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(bits, 14);
  return Buffer.concat([header, Buffer.from(body)]);
}

/** Pixel rows of a PNG this module wrote, without their filter byte. */
function pixels(url: string | undefined, side: number) {
  const png = Buffer.from(url!.split(",")[1], "base64");
  const at = png.indexOf("IDAT");
  const rows = inflateSync(
    png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)),
  );
  return Array.from({ length: side }, (_, y) => [
    ...rows.subarray(y * (side * 4 + 1) + 1, (y + 1) * (side * 4 + 1)),
  ]);
}

test("PNG and JPEG pass through, other types are refused", () => {
  expect(drawableIcon("data:image/png;base64,AA==")).toBe(
    "data:image/png;base64,AA==",
  );
  expect(drawableIcon("data:image/webp;base64,AA==")).toBeUndefined();
});

test("a 32-bit ICO keeps its colours, transparency and row order", () => {
  // Stored bottom row first, as blue, green, red, alpha.
  const rows = [
    [0, 0, 255, 255, 0, 255, 0, 255],
    [255, 0, 0, 255, 0, 0, 0, 0],
  ].flat();
  expect(pixels(drawableIcon(ico(bitmap(2, 32, rows), 2, 32)), 2)).toEqual([
    [0, 0, 255, 255, 0, 0, 0, 0],
    [255, 0, 0, 255, 0, 255, 0, 255],
  ]);
});

test("a 1-bit ICO reads its palette and mask", () => {
  const palette = [0, 0, 0, 0, 255, 255, 255, 0];
  const colours = [0b10000000, 0, 0, 0, 0b01000000, 0, 0, 0];
  const mask = [0, 0, 0, 0, 0b10000000, 0, 0, 0];
  const image = bitmap(2, 1, [...palette, ...colours, ...mask]);
  expect(pixels(drawableIcon(ico(image, 2, 1)), 2)).toEqual([
    [0, 0, 0, 0, 255, 255, 255, 255],
    [255, 255, 255, 255, 0, 0, 0, 255],
  ]);
});

test("a broken ICO gives no icon instead of an error", () => {
  expect(drawableIcon(ico(Buffer.from([1, 2, 3]), 16, 32))).toBeUndefined();
});
