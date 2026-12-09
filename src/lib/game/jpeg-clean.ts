/**
 * Strips metadata from a JPEG on the server: EXIF (where phones keep GPS
 * location, camera and time), XMP and comments. The browser already redraws
 * the photo, which drops them, but a direct upload could skip that step.
 *
 * Keeps what decoding needs: JFIF (APP0), the color profile (APP2
 * ICC_PROFILE), the Adobe marker (APP14), the tables and the image data.
 * Returns null when the file isn't a JPEG it can walk.
 */

const ICC = [0x49, 0x43, 0x43, 0x5f, 0x50, 0x52, 0x4f, 0x46, 0x49, 0x4c, 0x45]; // "ICC_PROFILE"

function isIcc(bytes: Uint8Array, start: number): boolean {
  return ICC.every((b, k) => bytes[start + k] === b);
}

function keep(marker: number, bytes: Uint8Array, dataStart: number): boolean {
  if (marker === 0xfe) return false; // comment
  if (marker < 0xe0 || marker > 0xef) return true; // tables, frame header and the rest
  if (marker === 0xe0 || marker === 0xee) return true; // JFIF, Adobe
  if (marker === 0xe2) return isIcc(bytes, dataStart);
  return false; // APP1 (EXIF, XMP) and other APPn
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function stripJpegMetadata(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 1 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    let marker = bytes[i + 1];
    while (marker === 0xff && i + 2 < bytes.length) {
      i++; // fill bytes before a marker
      marker = bytes[i + 1];
    }
    if (marker === 0xd9) {
      parts.push(bytes.subarray(i, i + 2));
      return concat(parts);
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      parts.push(bytes.subarray(i, i + 2)); // markers with no length
      i += 2;
      continue;
    }
    if (i + 4 > bytes.length) return null;
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (len < 2 || i + 2 + len > bytes.length) return null;
    if (marker === 0xda) {
      parts.push(bytes.subarray(i)); // start of scan: the rest is image data
      return concat(parts);
    }
    if (keep(marker, bytes, i + 4)) parts.push(bytes.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}
