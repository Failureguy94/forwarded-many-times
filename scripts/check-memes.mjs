// Lists which pictures in public/memes/manifest.json exist and which are missing.
// Usage: npm run check:memes   (exits 1 only if the manifest itself is broken)
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../public/memes/", import.meta.url));
const manifest = JSON.parse(readFileSync(dir + "manifest.json", "utf8"));
const files = new Set(readdirSync(dir));

const problems = [];
const seen = new Set();
for (const m of manifest) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id ?? "")) problems.push(`${m.id}: id must be kebab-case`);
  if (seen.has(m.id)) problems.push(`${m.id}: duplicate id`);
  seen.add(m.id);
  for (const k of ["filename", "title", "alt"]) if (!m[k]) problems.push(`${m.id}: missing ${k}`);
  if (!Array.isArray(m.tags) || m.tags.length < 2 || m.tags.length > 4) problems.push(`${m.id}: needs 2-4 tags`);
}

const missing = manifest.filter((m) => !files.has(m.filename));
console.log(`Memes ready: ${manifest.length - missing.length}/${manifest.length}\n`);
for (const m of manifest) console.log(`[${files.has(m.filename) ? "x" : " "}] ${m.filename}${files.has(m.filename) ? "" : `  (${m.title})`}`);

const listed = new Set(manifest.map((m) => m.filename));
const extra = [...files].filter((f) => f !== "manifest.json" && !listed.has(f));
if (extra.length) console.log(`\nIn the folder but not in the manifest: ${extra.join(", ")}`);
if (problems.length) {
  console.error(`\nManifest problems:\n- ${problems.join("\n- ")}`);
  process.exitCode = 1;
}
