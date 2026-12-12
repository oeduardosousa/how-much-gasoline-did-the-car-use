/**
 * Repeatable import: Inmetro PBE Veicular PDFs (data/raw/, see fetch-pbe.ts)
 * → validated catalogue (src/data/cars.json) + report (data/import-report.json).
 *
 * - Only gasoline, ethanol and flex cars (combustion or hybrid) go into the
 *   catalogue. Electric, plug-in hybrid and diesel rows are counted and left out.
 * - A row is rejected if a needed km/L figure is missing or impossible; it is
 *   flagged (kept) if a figure is merely unusual. Nothing is filled in.
 * - Rows that are identical in every field within one table are merged.
 *
 * Usage: npm run data:import
 */
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { carSchema, catalogueSchema, checkPlausibility, type Car, type Issue } from "../../src/lib/cars/schema";
import { classify, cleanName, normalizeBrand, pair, slug } from "./pbe-normalize";
import { layoutForYear, parseTable, type RawRow } from "./pbe-parse";
import { readPdfPages } from "./pdf-text";

type SourceFile = { id: string; tableYear: number | null; label: string; fileName: string; pageUpdated: string; url: string };
type ReportRow = { year: number; page: number; row: string; issues: Issue[] | string[] };

const root = process.cwd();

async function main() {
  const sources = JSON.parse(await readFile(path.join(root, "data", "sources.json"), "utf8")) as {
    page: string;
    license: string;
    files: SourceFile[];
  };
  const manifest = JSON.parse(await readFile(path.join(root, "data", "raw-manifest.json"), "utf8")) as Record<
    string,
    { sha256: string }
  >;

  const cars: Car[] = [];
  const rejected: ReportRow[] = [];
  const flagged: ReportRow[] = [];
  const perYear: Record<number, Record<string, number>> = {};
  const warnings: string[] = [];

  for (const file of sources.files.filter((f) => f.tableYear !== null)) {
    const year = file.tableYear!;
    const filePath = path.join(root, "data", "raw", `${file.id}.pdf`);
    const bytes = await readFile(filePath);
    const sha = createHash("sha256").update(bytes).digest("hex");
    if (manifest[file.id]?.sha256 !== sha) throw new Error(`${file.id}: file differs from raw-manifest.json; run data:fetch`);

    const pages = await readPdfPages(filePath);
    const { rows, warnings: pageWarnings } = parseTable(pages, layoutForYear(year));
    warnings.push(...pageWarnings.map((w) => `${year} ${w}`));
    const counts = (perYear[year] = { parsed: rows.length, kept: 0, merged: 0, rejected: 0, flagged: 0, electric: 0, "plug-in-hybrid": 0, diesel: 0, "unknown-fuel": 0, "conflicting-row": 0 });
    const seen = new Map<string, Car>();

    for (const row of rows) {
      const label = describe(row);
      const classified = classify(row);
      if (classified.kind === "excluded") {
        counts[classified.reason]++;
        if (classified.reason === "unknown-fuel" || classified.reason === "conflicting-row") rejected.push({ year, page: row.page, row: label, issues: [classified.detail] });
        continue;
      }
      const gasoline = pair(row.kml.gasolineCity, row.kml.gasolineHighway);
      const ethanol = pair(row.kml.ethanolCity, row.kml.ethanolHighway);
      const candidate = {
        brand: normalizeBrand(row.brand),
        model: cleanName(row.model),
        version: cleanName(row.version),
        year,
        engine: cleanName(row.engine),
        transmission: cleanName(row.transmission),
        fuel: classified.fuel,
        propulsion: classified.propulsion,
        kmPerLitre: {
          gasoline: classified.fuel === "ethanol" ? null : gasoline,
          ethanol: classified.fuel === "gasoline" ? null : ethanol,
        },
        flags: [] as string[],
        source: { fileId: file.id, table: file.label, tableDate: file.pageUpdated, page: row.page, url: file.url },
      };
      const issues: Issue[] = [
        ...row.problems.map((p) => ({ level: "reject" as const, rule: "parse", detail: p })),
        ...checkPlausibility(candidate),
      ];
      if (!candidate.brand || !candidate.model) issues.push({ level: "reject", rule: "missing-name", detail: "brand or model empty" });
      if (classified.fuel === "gasoline" && (row.kml.ethanolCity || row.kml.ethanolHighway)) {
        issues.push({ level: "flag", rule: "fuel-code-mismatch", detail: "gasoline car with ethanol figures (ignored)" });
      }
      candidate.flags = issues.filter((x) => x.level === "flag").map((x) => `${x.rule}: ${x.detail}`);
      const key = JSON.stringify({ ...candidate, source: undefined });
      const id = `${year}-${slug(candidate.brand)}-${slug(candidate.model)}-${slug(candidate.version)}-${slug(candidate.engine)}-${slug(candidate.transmission)}-${candidate.fuel}`;
      const parsed = carSchema.safeParse({ id, ...candidate });
      if (!parsed.success) {
        issues.push(...parsed.error.issues.map((i) => ({ level: "reject" as const, rule: "schema", detail: i.message })));
      }
      if (issues.some((i) => i.level === "reject")) {
        counts.rejected++;
        rejected.push({ year, page: row.page, row: label, issues });
        continue;
      }
      if (seen.has(key)) {
        counts.merged++;
        continue;
      }
      let uniqueId = id;
      for (let n = 2; cars.some((c) => c.id === uniqueId); n++) uniqueId = `${id}-${n}`;
      const car = { ...parsed.data!, id: uniqueId };
      seen.set(key, car);
      cars.push(car);
      counts.kept++;
      if (issues.length) {
        counts.flagged++;
        flagged.push({ year, page: row.page, row: label, issues });
      }
    }
  }

  const years = [...new Set(cars.map((c) => c.year))].sort((a, b) => a - b);
  const catalogue = catalogueSchema.parse({
    meta: {
      source: "Inmetro – Programa Brasileiro de Etiquetagem Veicular (PBE Veicular)",
      sourcePage: sources.page,
      license: sources.license,
      method:
        "km/L figures are Inmetro's published values: lab tests to NBR 7024 adjusted by Inmetro to simulate common real-use conditions (adjustment adopted in 2010; the 2009 table's adjusted values are used).",
      generatedAt: new Date().toISOString().slice(0, 10),
      coverage: { minYear: years[0], maxYear: years[years.length - 1], years },
      count: cars.length,
    },
    cars,
  });

  await mkdir(path.join(root, "src", "data"), { recursive: true });
  await writeFile(path.join(root, "src", "data", "cars.json"), `${JSON.stringify(catalogue)}\n`);
  await writeFile(
    path.join(root, "data", "import-report.json"),
    `${JSON.stringify({ generatedAt: catalogue.meta.generatedAt, perYear, warnings, rejected, flagged }, null, 2)}\n`,
  );

  console.log("year  parsed  kept merged rejected flagged electric phev diesel unknown conflict");
  for (const [year, c] of Object.entries(perYear)) {
    console.log(
      `${year}  ${String(c.parsed).padStart(6)} ${String(c.kept).padStart(5)} ${String(c.merged).padStart(6)} ${String(c.rejected).padStart(8)} ${String(c.flagged).padStart(7)} ${String(c.electric).padStart(8)} ${String(c["plug-in-hybrid"]).padStart(4)} ${String(c.diesel).padStart(6)} ${String(c["unknown-fuel"]).padStart(7)} ${String(c["conflicting-row"]).padStart(8)}`,
    );
  }
  console.log(`catalogue: ${cars.length} cars, years ${years[0]}–${years[years.length - 1]}; warnings ${warnings.length}`);
}

function describe(row: RawRow): string {
  const k = row.kml;
  return `${row.brand} | ${row.model} | ${row.version} | ${row.engine} | ${row.transmission} | ${row.fuelCode} | E ${k.ethanolCity}/${k.ethanolHighway} G ${k.gasolineCity}/${k.gasolineHighway}`;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
