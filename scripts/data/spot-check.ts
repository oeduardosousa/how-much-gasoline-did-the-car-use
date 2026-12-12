/**
 * Spot-check: picks random catalogue rows (seeded, repeatable) plus any rows
 * named with --extra, and renders, for each, the table header and that row
 * straight from the PDF page as an image. A person then reads the image and
 * compares it with the extracted values printed next to it.
 *
 * Usage: npx tsx scripts/data/spot-check.ts <outDir> [--n 32] [--seed 2026]
 *        [--also-years 2009,2010] [--extra "2025:6:EQS 450 4M" ...]   (year:page:text in the row)
 * The images are derived from the PDFs, so they are written outside the repo.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createCanvas, type Canvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Catalogue } from "../../src/lib/cars/schema";
import { cleanName, parseKmPerLitre } from "./pbe-normalize";
import { layoutForYear, parseTable, type RawRow } from "./pbe-parse";
import { readPdfPages, type Page } from "./pdf-text";

const args = process.argv.slice(2);
const outDir = args[0];
if (!outDir) throw new Error("usage: spot-check <outDir> [--n 32] [--seed 2026] [--extra year:page:text]");
const opt = (name: string, fallback: string) => {
  const k = args.indexOf(`--${name}`);
  return k >= 0 ? args[k + 1] : fallback;
};
const n = Number(opt("n", "32"));
const seed = Number(opt("seed", "2026"));
const extras = args.flatMap((a, k) => (args[k - 1] === "--extra" ? [a] : []));

// mulberry32: small seeded PRNG so the sample is repeatable.
function rng(s: number) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Sample = { label: string; year: number; page: number; match: (r: RawRow) => boolean; expected: string };

async function main() {
  const root = process.cwd();
  const catalogue = JSON.parse(await readFile(path.join(root, "src", "data", "cars.json"), "utf8")) as Catalogue;
  const random = rng(seed);
  const picked = new Set<number>();
  while (picked.size < Math.min(n, catalogue.cars.length)) picked.add(Math.floor(random() * catalogue.cars.length));
  // --also-years: one extra random car from each listed year (covers rare layouts).
  for (const year of opt("also-years", "").split(",").filter(Boolean).map(Number)) {
    const pool = catalogue.cars.map((c, k) => (c.year === year ? k : -1)).filter((k) => k >= 0 && !picked.has(k));
    if (pool.length) picked.add(pool[Math.floor(random() * pool.length)]);
  }

  const samples: Sample[] = [...picked].map((index, k) => {
    const car = catalogue.cars[index];
    const g = car.kmPerLitre.gasoline;
    const e = car.kmPerLitre.ethanol;
    return {
      label: `R${String(k + 1).padStart(2, "0")}`,
      year: car.year,
      page: car.source.page,
      match: (r) =>
        cleanName(r.model) === car.model &&
        cleanName(r.version) === car.version &&
        cleanName(r.engine) === car.engine &&
        cleanName(r.transmission) === car.transmission &&
        (g === null || (parseKmPerLitre(r.kml.gasolineCity) === g.city && parseKmPerLitre(r.kml.gasolineHighway) === g.highway)) &&
        (e === null || (parseKmPerLitre(r.kml.ethanolCity) === e.city && parseKmPerLitre(r.kml.ethanolHighway) === e.highway)),
      expected: `${car.brand} | ${car.model} | ${car.version} | ${car.engine} | ${car.transmission} | ${car.fuel} | G ${g ? `${g.city}/${g.highway}` : "—"} | E ${e ? `${e.city}/${e.highway}` : "—"}`,
    };
  });
  extras.forEach((spec, k) => {
    const [year, page, text] = spec.split(":");
    samples.push({
      label: `X${k + 1}`,
      year: Number(year),
      page: Number(page),
      match: (r) => `${r.brand} ${r.model} ${r.version} ${describe(r)}`.includes(text),
      expected: `(rejected or suspicious row: "${text}")`,
    });
  });

  await mkdir(outDir, { recursive: true });
  const lines: string[] = [];
  const byYear = new Map<number, Sample[]>();
  for (const s of samples) byYear.set(s.year, [...(byYear.get(s.year) ?? []), s]);

  for (const [year, list] of [...byYear].sort((a, b) => a[0] - b[0])) {
    const file = path.join(root, "data", "raw", `pbev-${year}.pdf`);
    const pages = await readPdfPages(file);
    const { rows } = parseTable(pages, layoutForYear(year));
    const task = getDocument({ data: new Uint8Array(await readFile(file)), verbosity: 0 });
    const doc = await task.promise;
    for (const s of list) {
      const row = rows.find((r) => r.page === s.page && s.match(r));
      if (!row) {
        lines.push(`${s.label} ${year} p${s.page}: ROW NOT FOUND — ${s.expected}`);
        continue;
      }
      const page = pages[s.page - 1];
      const headerPage = findHeaderPage(pages, s.page);
      const image = await renderSample(doc, page, headerPage, row);
      const out = path.join(outDir, `${s.label}-${year}-p${s.page}.png`);
      await writeFile(out, await image.encode("png"));
      lines.push(`${s.label} ${year} p${s.page}: ${s.expected}\n     parsed: ${describe(row)}\n     image: ${out}`);
    }
    await task.destroy();
  }
  const report = lines.join("\n");
  await writeFile(path.join(outDir, "spot-check.txt"), `${report}\n`);
  console.log(report);
}

function describe(r: RawRow) {
  const k = r.kml;
  return `${r.brand} | ${r.model} | ${r.version} | ${r.engine} | ${r.transmission} | ${r.fuelCode} | E ${k.ethanolCity}/${k.ethanolHighway} G ${k.gasolineCity}/${k.gasolineHighway}`;
}

function brandLabel(page: Page) {
  return page.items.find(
    (b) => b.str.trim() === "Marca" && page.items.some((i) => i.str.trim() === "Modelo" && Math.abs(i.y - b.y) < page.height * 0.03),
  );
}

function findHeaderPage(pages: Page[], pageNumber: number): Page {
  for (let k = pageNumber - 1; k >= 0; k--) if (brandLabel(pages[k])) return pages[k];
  return pages[pageNumber - 1];
}

/** Renders the header band and the row band of the page, upright, stacked. */
async function renderSample(
  doc: Awaited<ReturnType<typeof getDocument>["promise"]>,
  page: Page,
  headerPage: Page,
  row: RawRow,
): Promise<Canvas> {
  const label = brandLabel(headerPage)!;
  const headerItems = headerPage.items.filter((i) => i.y > label.y - headerPage.height * 0.05 && i.y < label.y + headerPage.height * 0.15);
  const kmlRight = Math.max(...headerItems.filter((i) => /^(Cidade|Estrada|Gasolina|Etanol|Álcool)$/.test(i.str.trim())).map((i) => i.x + i.width));
  const x0 = label.x - page.width * 0.08;
  const x1 = Math.min(page.width, kmlRight + page.width * 0.03);
  const rowHalf = page.height * (page.rotated ? 0.014 : 0.012);
  const header = await renderBand(doc, headerPage, x0, x1, label.y - headerPage.height * 0.01, label.y + headerPage.height * 0.13);
  const body = await renderBand(doc, page, x0, x1, row.y - rowHalf * 1.6, row.y + rowHalf * 1.6);
  const out = createCanvas(Math.max(header.width, body.width), header.height + body.height + 6);
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#c00";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(header, 0, 0);
  ctx.drawImage(body, 0, header.height + 6);
  return out;
}

/** Renders the box [x0,x1]×[yLow,yHigh] of the upright frame to an upright image. */
async function renderBand(
  doc: Awaited<ReturnType<typeof getDocument>["promise"]>,
  page: Page,
  x0: number,
  x1: number,
  yLow: number,
  yHigh: number,
): Promise<Canvas> {
  const pdfPage = await doc.getPage(page.number);
  const scale = 2600 / (x1 - x0);
  const viewport = pdfPage.getViewport({ scale });
  const full = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const ctx = full.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, full.width, full.height);
  await pdfPage.render({ canvas: full as unknown as HTMLCanvasElement, canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport }).promise;
  // Upright (X, Y) → PDF user space: normal pages are identical; rotated pages
  // were mapped X = y_pdf, Y = -x_pdf.
  const toPdf = (X: number, Y: number) => (page.rotated ? [-Y, X] : [X, Y]);
  const corners = [toPdf(x0, yLow), toPdf(x1, yLow), toPdf(x0, yHigh), toPdf(x1, yHigh)].map(([x, y]) =>
    viewport.convertToViewportPoint(x, y),
  );
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const sx = Math.max(0, Math.floor(Math.min(...xs)));
  const sy = Math.max(0, Math.floor(Math.min(...ys)));
  const sw = Math.min(full.width - sx, Math.ceil(Math.max(...xs)) - sx);
  const sh = Math.min(full.height - sy, Math.ceil(Math.max(...ys)) - sy);
  // A page with its own /Rotate is already drawn upright by the viewport: only
  // turn the crop when it still comes out taller than wide.
  if (sw >= sh) {
    const band = createCanvas(sw, sh);
    band.getContext("2d").drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
    pdfPage.cleanup();
    return band;
  }
  // Text runs bottom-to-top in the crop: rotate it 90° clockwise to read it.
  const band = createCanvas(sh, sw);
  const bctx = band.getContext("2d");
  bctx.translate(sh, 0);
  bctx.rotate(Math.PI / 2);
  bctx.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
  pdfPage.cleanup();
  return band;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
