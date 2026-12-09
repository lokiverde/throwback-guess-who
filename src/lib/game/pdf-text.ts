/**
 * Text helpers for the offline slideshow PDF. The PDF uses the built-in
 * Helvetica font (WinAnsi), so characters outside Latin-1 are swapped for
 * plain equivalents or dropped instead of crashing the export.
 */

export function toWinAnsi(text: string): string {
  return text
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[\r\n\t]/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/gu, "");
}

/** Greedy word wrap. Overflow past maxLines ends the last line with "...". */
export function wrapText(
  text: string,
  width: (s: string) => number,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(`${last} ${word}`) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let tail = kept[maxLines - 1].split(" ");
  while (tail.length > 1 && width(`${tail.join(" ")}...`) > maxWidth) tail = tail.slice(0, -1);
  return [...kept.slice(0, maxLines - 1), `${tail.join(" ")}...`];
}
