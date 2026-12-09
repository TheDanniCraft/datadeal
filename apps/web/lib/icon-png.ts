import { crc32, deflateSync } from "node:zlib";

const pngStart = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const maxSide = 512;

function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** RGBA pixels, top row first, as a PNG file. */
function encodePng(width: number, height: number, rgba: Buffer) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++)
    rgba.copy(
      rows,
      y * (width * 4 + 1) + 1,
      y * width * 4,
      (y + 1) * width * 4,
    );
  return Buffer.concat([
    pngStart,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An ICO's bitmap: colour rows, bottom first, then a 1-bit "hidden" mask. */
function decodeBitmap(data: Buffer) {
  const start = data.readUInt32LE(0);
  const width = data.readInt32LE(4);
  const height = data.readInt32LE(8) / 2;
  const bits = data.readUInt16LE(14);
  if (
    data.readUInt32LE(16) !== 0 ||
    ![1, 4, 8, 24, 32].includes(bits) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > maxSide ||
    height > maxSide
  )
    return;
  const colors = bits <= 8 ? data.readUInt32LE(32) || 1 << bits : 0;
  const pixels = start + colors * 4;
  const stride = Math.ceil((width * bits) / 32) * 4;
  const mask = pixels + stride * height;
  const maskStride = Math.ceil(width / 32) * 4;
  const rgba = Buffer.alloc(width * height * 4);
  let visible = false;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const row = height - 1 - y;
      const to = (y * width + x) * 4;
      let from = pixels + row * stride + (x * bits) / 8;
      if (bits <= 8) {
        const byte = data.readUInt8(pixels + row * stride + ((x * bits) >> 3));
        const index =
          (byte >> (8 - bits - ((x * bits) % 8))) & ((1 << bits) - 1);
        from = start + index * 4;
      }
      rgba[to] = data.readUInt8(from + 2);
      rgba[to + 1] = data.readUInt8(from + 1);
      rgba[to + 2] = data.readUInt8(from);
      if (bits === 32) rgba[to + 3] = data.readUInt8(from + 3);
      else {
        const byte = data[mask + row * maskStride + (x >> 3)] ?? 0;
        rgba[to + 3] = (byte >> (7 - (x % 8))) & 1 ? 0 : 255;
      }
      visible ||= rgba[to + 3] > 0;
    }
  // Some old 32-bit icons leave the alpha channel empty.
  if (!visible) for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  return encodePng(width, height, rgba);
}

/**
 * The picture renderer draws PNG and JPEG but not ICO, so this takes the
 * largest image out of an ICO file. Returns undefined for anything broken.
 */
export function drawableIcon(dataUrl: string) {
  const [type, encoded = ""] = dataUrl.split(",", 2);
  if (/^data:image\/(png|jpeg);/.test(type)) return dataUrl;
  if (type !== "data:image/x-icon;base64") return;
  const file = Buffer.from(encoded, "base64");
  try {
    const entries = Array.from({ length: file.readUInt16LE(4) }, (_, i) => {
      const at = 6 + i * 16;
      return {
        width: file[at] || 256,
        bits: file.readUInt16LE(at + 6),
        size: file.readUInt32LE(at + 8),
        offset: file.readUInt32LE(at + 12),
      };
    }).sort((a, b) => b.width - a.width || b.bits - a.bits);
    for (const { offset, size } of entries) {
      const data = file.subarray(offset, offset + size);
      const png = data.subarray(0, 8).equals(pngStart)
        ? data
        : decodeBitmap(data);
      if (png) return "data:image/png;base64," + png.toString("base64");
    }
  } catch {
    /* A truncated file: no icon. */
  }
}
