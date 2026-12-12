/**
 * Thin wrapper over pdfjs-dist: returns each page's text items with their
 * positions. Pages whose text is rotated 90° (the 2009–2012 and 2021 tables
 * are printed sideways) are turned back into the normal reading frame, so a
 * table row is always a horizontal line.
 */
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** rot: text direction in degrees as printed (0 = normal, 90 = bottom-to-top). */
export type TextItem = { str: string; x: number; y: number; width: number; height: number; rot: number };
export type Line = { y: number; items: TextItem[] };
export type Page = { number: number; width: number; height: number; rotated: boolean; items: TextItem[]; lines: Line[] };

export async function readPdfPages(file: string): Promise<Page[]> {
  const data = new Uint8Array(await readFile(file));
  const task = getDocument({ data, useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  const pages: Page[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      // Raw page box (ignores the page /Rotate flag; text positions are in this space).
      const [vx0, vy0, vx1, vy1] = page.view;
      const boxWidth = vx1 - vx0;
      const boxHeight = vy1 - vy0;
      const content = await page.getTextContent();
      const raw: TextItem[] = [];
      for (const item of content.items) {
        if (!("str" in item) || item.str.trim() === "") continue;
        const [a, b] = item.transform as number[];
        const rot = Math.round((Math.atan2(b, a) * 180) / Math.PI);
        raw.push({ str: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height, rot });
      }
      const rotated = raw.filter((i) => i.rot === 90).length > raw.length / 2;
      // Rotated 90° (bottom-to-top text): reading direction is +y and the next
      // line is +x. Map to a normal frame where reading is +x and next line is -y.
      const items = rotated ? raw.map((i) => ({ ...i, x: i.y, y: -i.x })) : raw;
      pages.push({
        number: n,
        width: rotated ? boxHeight : boxWidth,
        height: rotated ? boxWidth : boxHeight,
        rotated,
        items,
        lines: groupLines(items),
      });
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return pages;
}

/** Groups items sharing a baseline into lines, top to bottom, left to right. */
export function groupLines(items: TextItem[], tolerance?: number): Line[] {
  const heights = items.map((i) => i.height).filter((h) => h > 0).sort((a, b) => a - b);
  const median = heights[Math.floor(heights.length / 2)] ?? 6;
  const tol = tolerance ?? Math.max(1, median * 0.4);
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const item of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - item.y) <= tol) last.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  for (const line of lines) line.items.sort((a, b) => a.x - b.x);
  return lines;
}

export function lineText(line: Line, sep = " | "): string {
  return line.items.map((i) => i.str.trim()).join(sep);
}
