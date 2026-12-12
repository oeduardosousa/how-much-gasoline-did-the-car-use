/**
 * Turns the pages of one PBE Veicular table into raw rows.
 *
 * Every table year since 2009 is a grid with one car per row (the 2009–2012
 * and 2021 PDFs print it sideways; pdf-text.ts turns those pages upright).
 * Column positions are read from the header labels on each page, never
 * assumed, because the layout changes from year to year:
 *
 * - "fuel-pairs" (2013–2026): Cidade/Estrada labels appear once per fuel,
 *   ethanol pair first, then gasoline (then electric, ignored).
 * - "cycle-pairs" (2009–2012): one Cidade and one Estrada label, each with
 *   Álcool|Etanol / Gasolina sub-labels.
 *
 * In the 2009 table the figures in brackets are the adjusted (real-use)
 * values; the plain ones are the raw lab results and are ignored.
 */
import type { Line, Page, TextItem } from "./pdf-text";

export type Layout = { kml: "fuel-pairs" | "cycle-pairs"; adjustedInBrackets: boolean };

export function layoutForYear(year: number): Layout {
  if (year === 2009) return { kml: "cycle-pairs", adjustedInBrackets: true };
  if (year <= 2012) return { kml: "cycle-pairs", adjustedInBrackets: false };
  return { kml: "fuel-pairs", adjustedInBrackets: false };
}

export type RawRow = {
  page: number;
  /** Baseline of the row in the upright frame (used by the spot-check to crop the PDF). */
  y: number;
  category: string;
  brand: string;
  model: string;
  version: string;
  engine: string;
  transmission: string;
  fuelCode: string;
  propulsion: string;
  kml: { ethanolCity: string | null; ethanolHighway: string | null; gasolineCity: string | null; gasolineHighway: string | null };
  problems: string[];
};

export type PageResult = { rows: RawRow[]; warnings: string[]; header?: Header };

type Header = {
  anchors: { col: TextColumn; x: number }[];
  kmlAnchors: { col: KmlColumn; x: number }[];
  kmlTolerance: number;
  textLimit: number;
};

type TextColumn = "category" | "brand" | "model" | "version" | "engine" | "transmission" | "ac" | "steering" | "propulsion" | "fuel";
type KmlColumn = keyof RawRow["kml"];

const LABELS: Record<TextColumn, RegExp> = {
  category: /^Categoria$/,
  brand: /^Marca$/,
  model: /^Modelo$/,
  version: /^Vers[ãa]o$/,
  engine: /^Motor$/,
  transmission: /^(Velocidades( \(nº\))?|Transmissão)$/,
  ac: /^(Cond\.|Ar)$/,
  steering: /^(Direção( Assistida)?|Assistida)$/,
  propulsion: /^Propulsão$/,
  fuel: /^Combustível$/,
};

const KML_PLAIN = /^\d{1,2}[.,]\d$/;
const KML_BRACKETED = /^\(\s*(\d{1,2}[.,]\d)\s*\)$/;
const PLACEHOLDER = /^(\\|-|ND|N\/D|—)$/;
const PROPULSION = /^(Combustão|Combustao|Híbrido|Hibrido|Plug-in|Híbrido Plug-in|Elétrico|Eletrico)$/i;

const center = (i: TextItem) => i.x + i.width / 2;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();


/** Parses every page of a table, carrying the last header forward to pages printed without one. */
export function parseTable(pages: Page[], layout: Layout): { rows: RawRow[]; warnings: string[] } {
  const rows: RawRow[] = [];
  const warnings: string[] = [];
  let header: Header | undefined;
  for (const page of pages) {
    const result = parsePage(page, layout, header);
    rows.push(...result.rows);
    warnings.push(...result.warnings);
    header = result.header;
  }
  return { rows, warnings };
}

function readHeader(
  headerItems: TextItem[],
  brandY: number,
  layout: Layout,
  pageNumber: number,
  warnings: string[],
): Header | undefined {
  const anchors: Header["anchors"] = [];
  for (const col of Object.keys(LABELS) as TextColumn[]) {
    const found = headerItems.filter((i) => LABELS[col].test(clean(i.str)));
    found.sort((a, b) => Math.abs(a.y - brandY) - Math.abs(b.y - brandY));
    if (found[0]) anchors.push({ col, x: center(found[0]) });
  }
  for (const required of ["brand", "model", "engine", "fuel"] as const) {
    if (!anchors.some((a) => a.col === required)) warnings.push(`p${pageNumber}: missing ${required} label`);
  }
  const kmlAnchors = findKmlAnchors(headerItems, layout, pageNumber, warnings);
  if (kmlAnchors.length < 4) return undefined;
  const kmlXs = kmlAnchors.map((a) => a.x).sort((a, b) => a - b);
  const minGap = Math.min(...kmlXs.slice(1).map((x, k) => x - kmlXs[k]));
  const fuelAnchor = anchors.find((a) => a.col === "fuel");
  const textLimit = fuelAnchor ? fuelAnchor.x + minGap : Math.min(...kmlXs) - minGap;
  return { anchors, kmlAnchors, kmlTolerance: minGap * 0.5, textLimit };
}

export function parsePage(page: Page, layout: Layout, previous?: Header): PageResult {
  const warnings: string[] = [];
  // The table header: the "Marca" label that has a "Modelo" label beside it.
  const brandLabels = page.items.filter((i) => LABELS.brand.test(clean(i.str)));
  const brandLabel = brandLabels.find((b) =>
    page.items.some((i) => LABELS.model.test(clean(i.str)) && Math.abs(i.y - b.y) < page.height * 0.03),
  );
  const kmlToken = (s: string) => (layout.adjustedInBrackets ? KML_BRACKETED.test(s) : KML_PLAIN.test(s));
  let header: Header;
  let dataTop: number;
  if (brandLabel) {
    const firstData = page.lines.find((l) => l.y < brandLabel.y && l.items.some((i) => kmlToken(clean(i.str))));
    if (!firstData) return { rows: [], warnings: [`p${page.number}: header but no km/L values`], header: previous };
    const zoneTop = brandLabel.y + page.height * 0.15;
    const headerItems = page.items.filter((i) => i.y <= zoneTop && i.y > firstData.y + 0.5);
    const found = readHeader(headerItems, brandLabel.y, layout, page.number, warnings);
    if (!found) return { rows: [], warnings, header: previous };
    header = found;
    dataTop = firstData.y + 0.5 + page.height * 0.02;
  } else if (previous) {
    // Continuation page without its own header (2021): same columns as before.
    header = previous;
    dataTop = Number.POSITIVE_INFINITY;
  } else {
    return { rows: [], warnings: [`p${page.number}: no table header`], header: previous };
  }
  const { anchors, kmlAnchors, kmlTolerance, textLimit } = header;

  // Data lines and record anchors (lines with a brand cell).
  const dataLines = page.lines.filter((l) => l.y <= dataTop);
  const assignText = (item: TextItem): TextColumn | null => {
    if (center(item) > textLimit) return null;
    let best: { col: TextColumn; d: number } | null = null;
    for (const a of anchors) {
      const d = Math.abs(a.x - center(item));
      if (!best || d < best.d) best = { col: a.col, d };
    }
    return best?.col ?? null;
  };
  const isRecordLine = (l: Line) =>
    l.items.some((i) => assignText(i) === "brand" && /[A-Za-zÀ-ú]/.test(i.str) && !kmlToken(clean(i.str)));
  const recordLines = dataLines.filter(isRecordLine);
  if (recordLines.length === 0) return { rows: [], warnings: [...warnings, `p${page.number}: no data rows`], header };
  const spacings = recordLines.slice(1).map((l, k) => recordLines[k].y - l.y).sort((a, b) => a - b);
  const rowSpacing = spacings[Math.floor(spacings.length / 2)] ?? page.height * 0.03;
  const attach = new Map<Line, Line[]>(recordLines.map((l) => [l, [l]]));
  for (const line of dataLines) {
    if (attach.has(line)) continue;
    let best: { rec: Line; d: number } | null = null;
    for (const rec of recordLines) {
      const d = Math.abs(rec.y - line.y);
      if (!best || d < best.d) best = { rec, d };
    }
    if (best && best.d <= rowSpacing * 0.6) attach.get(best.rec)!.push(line);
  }

  const rows: RawRow[] = [];
  for (const [recordLine, lines] of attach) {
    lines.sort((a, b) => b.y - a.y);
    const text: Record<TextColumn, string[]> = {
      category: [], brand: [], model: [], version: [], engine: [], transmission: [], ac: [], steering: [], propulsion: [], fuel: [],
    };
    const kml: Record<KmlColumn, string[]> = { ethanolCity: [], ethanolHighway: [], gasolineCity: [], gasolineHighway: [] };
    const problems: string[] = [];
    for (const line of lines) {
      for (const item of line.items) {
        const s = clean(item.str);
        if (PROPULSION.test(s) && center(item) < textLimit) {
          text.propulsion.push(s);
          continue;
        }
        const col = assignText(item);
        if (col) {
          text[col].push(s);
          continue;
        }
        if (!kmlToken(s) && !PLACEHOLDER.test(s)) continue;
        let nearest: { col: KmlColumn; d: number } | null = null;
        for (const a of kmlAnchors) {
          const d = Math.abs(a.x - center(item));
          if (!nearest || d < nearest.d) nearest = { col: a.col, d };
        }
        if (nearest && nearest.d <= kmlTolerance) {
          if (kmlToken(s)) kml[nearest.col].push(layout.adjustedInBrackets ? s.match(KML_BRACKETED)![1] : s);
        }
      }
    }
    const one = (col: KmlColumn) => {
      if (kml[col].length > 1) problems.push(`several values in ${col}: ${kml[col].join(" ")}`);
      return kml[col][0] ?? null;
    };
    rows.push({
      page: page.number,
      y: recordLine.y,
      category: text.category.join(" "),
      brand: text.brand.join(" "),
      model: text.model.join(" "),
      version: text.version.join(" "),
      engine: text.engine.join(" "),
      transmission: text.transmission.join(" "),
      fuelCode: text.fuel.join(" "),
      propulsion: text.propulsion.join(" "),
      kml: {
        ethanolCity: one("ethanolCity"),
        ethanolHighway: one("ethanolHighway"),
        gasolineCity: one("gasolineCity"),
        gasolineHighway: one("gasolineHighway"),
      },
      problems,
    });
  }
  return { rows, warnings, header };
}

function findKmlAnchors(
  headerItems: TextItem[],
  layout: Layout,
  pageNumber: number,
  warnings: string[],
): { col: KmlColumn; x: number }[] {
  if (layout.kml === "fuel-pairs") {
    const labels = headerItems.filter((i) => /^(Cidade|Estrada)$/.test(clean(i.str))).sort((a, b) => a.x - b.x);
    const cities = labels.filter((l) => clean(l.str) === "Cidade");
    const highways = labels.filter((l) => clean(l.str) === "Estrada");
    if (cities.length < 2 || highways.length < 2) {
      warnings.push(`p${pageNumber}: expected 2+ Cidade/Estrada labels, found ${cities.length}/${highways.length}`);
      return [];
    }
    // Ethanol pair first, gasoline second (checked against every flex row later).
    if (!(cities[0].x < highways[0].x && highways[0].x < cities[1].x && cities[1].x < highways[1].x)) {
      warnings.push(`p${pageNumber}: unexpected Cidade/Estrada order`);
      return [];
    }
    return [
      { col: "ethanolCity", x: center(cities[0]) },
      { col: "ethanolHighway", x: center(highways[0]) },
      { col: "gasolineCity", x: center(cities[1]) },
      { col: "gasolineHighway", x: center(highways[1]) },
    ];
  }
  const city = headerItems.find((i) => clean(i.str) === "Cidade");
  const highway = headerItems.find((i) => clean(i.str) === "Estrada");
  const fuels = headerItems.filter((i) => /^(Álcool|Etanol|Gasolina)$/.test(clean(i.str))).sort((a, b) => a.x - b.x);
  if (!city || !highway || fuels.length !== 4) {
    warnings.push(`p${pageNumber}: cycle-pairs header not found (fuel labels: ${fuels.length})`);
    return [];
  }
  const order = fuels.map((f) => (clean(f.str) === "Gasolina" ? "G" : "E")).join("");
  if (order !== "EGEG" || !(center(city) < center(highway))) {
    warnings.push(`p${pageNumber}: unexpected fuel label order ${order}`);
    return [];
  }
  return [
    { col: "ethanolCity", x: center(fuels[0]) },
    { col: "gasolineCity", x: center(fuels[1]) },
    { col: "ethanolHighway", x: center(fuels[2]) },
    { col: "gasolineHighway", x: center(fuels[3]) },
  ];
}
