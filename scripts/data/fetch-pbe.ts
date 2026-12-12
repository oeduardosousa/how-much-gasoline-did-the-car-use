/**
 * Downloads the official Inmetro PBE Veicular PDFs listed in data/sources.json
 * into data/raw/ (git-ignored) and writes data/raw-manifest.json with the
 * size, SHA-256 and download time of each file, so every import is traceable.
 *
 * Usage: npm run data:fetch            (skips files already present)
 *        npm run data:fetch -- --force (downloads again)
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const rawDir = path.join(root, "data", "raw");
const force = process.argv.includes("--force");

type SourceFile = { id: string; url: string; fileName: string; tableYear: number | null };

async function main() {
  const sources = JSON.parse(await readFile(path.join(root, "data", "sources.json"), "utf8")) as {
    files: SourceFile[];
  };
  await mkdir(rawDir, { recursive: true });

  const manifest: Record<string, { bytes: number; sha256: string; retrievedAt: string; url: string }> = {};
  const manifestPath = path.join(root, "data", "raw-manifest.json");
  const previous = existsSync(manifestPath)
    ? (JSON.parse(await readFile(manifestPath, "utf8")) as typeof manifest)
    : {};

  for (const file of sources.files) {
    const target = path.join(rawDir, `${file.id}.pdf`);
    let bytes: Buffer;
    let retrievedAt: string;
    if (!force && existsSync(target) && previous[file.id]) {
      bytes = await readFile(target);
      retrievedAt = previous[file.id].retrievedAt;
      console.log(`skip  ${file.id} (already downloaded)`);
    } else {
      const response = await fetch(file.url, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`${file.id}: HTTP ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw new Error(`${file.id}: response is not a PDF`);
      }
      await writeFile(target, bytes);
      retrievedAt = new Date().toISOString();
      console.log(`fetch ${file.id} ${(bytes.length / 1024).toFixed(0)} KB`);
    }
    manifest[file.id] = {
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      retrievedAt,
      url: file.url,
    };
  }

  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`manifest written: ${Object.keys(manifest).length} files`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
