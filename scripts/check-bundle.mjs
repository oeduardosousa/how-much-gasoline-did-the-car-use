/**
 * Proves no server secret ships to the browser. Run after `next build`.
 * Scans every file in .next/static (what browsers download) for the server
 * variable names and, when they are set in this environment or in
 * .env.local, their values.
 * Prints only file names, never a secret.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SERVER_ONLY = ["ORS_API_KEY", "GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_FALLBACK_MODEL"];
const root = ".next/static";

// Without this the values in .env.local are unknown here and only names are checked.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local (CI, Vercel): the environment already holds the values.
}

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

let list;
try {
  list = files(root);
} catch {
  console.error(`No ${root}. Run \`npm run build\` first.`);
  process.exit(1);
}

const needles = SERVER_ONLY.flatMap((name) => {
  const value = process.env[name];
  // Short values (a model id) are not secret and could match by chance; check names for those.
  return value && value.length >= 20 && name !== "GEMINI_MODEL" ? [name, value] : [name];
});

const leaks = [];
for (const file of list) {
  const text = readFileSync(file, "utf8");
  for (const needle of needles) {
    if (text.includes(needle)) leaks.push({ file, what: SERVER_ONLY.includes(needle) ? needle : "a server key value" });
  }
}

if (leaks.length) {
  for (const leak of leaks) console.error(`LEAK: ${leak.what} in ${leak.file}`);
  process.exit(1);
}
console.log(`OK: ${list.length} browser files checked; no server variable names or values found.`);
