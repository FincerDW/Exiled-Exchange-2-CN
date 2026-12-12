import * as fs from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SCHEMA_URL, ValidFor } from "pathofexile-dat-schema";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datPkgUrl = (subpath) =>
  pathToFileURL(path.join(__dirname, "node_modules", "pathofexile-dat", subpath)).href;
const loaders = await import(datPkgUrl("dist/cli/bundle-loaders.js"));
const { exportFiles } = await import(datPkgUrl("dist/cli/export-files.js"));
const { exportAllRows } = await import(datPkgUrl("dist/cli/export-tables.js"));
const { getHeaderLength } = await import(datPkgUrl("dist/dat/header.js"));
const { readDatFile } = await import(datPkgUrl("dist/dat/dat-file.js"));

const repoRoot = path.resolve(__dirname, "..", "..");
const outDir = path.join(__dirname, ".cache");
const gameDir =
  process.env.POE2_CN_DIR ||
  "C:\\Game\\WeGameApps\\rail_apps\\流放之路：降临(2002052)";

const vendorCfg = JSON.parse(
  await fs.readFile(
    path.join(repoRoot, "dataParser", "data", "vendor", "config.json"),
    "utf8",
  ),
);

await fs.mkdir(outDir, { recursive: true });
console.log("Loading bundles index from:", gameDir);
const loader = await loaders.FileLoader.create(
  new loaders.CachingBundleLoader(new loaders.SteamBundleLoader(gameDir)),
);

// 1. Export all .csd files that exist in bundle
const existingFiles = [];
for (const f of vendorCfg.files) {
  const buf = await loader.tryGetFileContents(f);
  if (buf) existingFiles.push(f);
  else console.log("Skipping missing file:", f);
}
console.log(`Exporting ${existingFiles.length} stat description files...`);
await exportFiles({ files: existingFiles }, path.join(outDir, "files"), loader);

// 2. Load PoE2 schema
console.log("Fetching schema:", SCHEMA_URL);
const schema = await (await fetch(SCHEMA_URL)).json();

function importHeaders(name, datFile) {
  const foundByName = schema.tables.filter((s) => s.name === name);
  const sch =
    foundByName.find((s) => s.validFor & ValidFor.PoE2) ?? foundByName.at(0);
  if (!sch) throw new Error(`No schema for "${name}" found.`);
  const headers = [];
  let offset = 0;
  for (const column of sch.columns) {
    headers.push({
      name: column.name || "",
      offset,
      type: {
        array: column.array,
        interval: column.interval,
        integer:
          column.type === "u16"
            ? { unsigned: true, size: 2 }
            : column.type === "u32"
              ? { unsigned: true, size: 4 }
              : column.type === "i16"
                ? { unsigned: false, size: 2 }
                : column.type === "i32"
                  ? { unsigned: false, size: 4 }
                  : column.type === "enumrow"
                    ? { unsigned: false, size: 4 }
                    : undefined,
        decimal: column.type === "f32" ? { size: 4 } : undefined,
        string: column.type === "string" ? {} : undefined,
        boolean: column.type === "bool" ? {} : undefined,
        key:
          column.type === "row" || column.type === "foreignrow"
            ? { foreign: column.type === "foreignrow" }
            : undefined,
      },
    });
    offset += getHeaderLength(headers[headers.length - 1], datFile);
  }
  return headers;
}

const translations = [
  { name: "English", path: "Data/Balance" },
  { name: "Simplified Chinese", path: "Data/Balance/Simplified Chinese" },
];

const tablesToExport = [
  "ClientStrings",
  "BaseItemTypes",
  "Words",
  "UniqueStashLayout",
  "ItemVisualIdentity",
  "ItemClasses",
  "ItemClassCategories",
  "SkillGems",
  "Stats",
  "Tags",
  "PassiveSkills",
  "ExpeditionFactions",
  "SoulCores",
  "SoulCoreTypes",
  "SoulCoreStats",
  "SoulCoreStatCategories",
  "ArmourTypes",
  "WeaponTypes",
];

for (const tr of translations) {
  const dir = path.join(outDir, "tables", tr.name);
  await fs.mkdir(dir, { recursive: true });
  loader.bundleLoader.clearBundleCache();
  for (const name of tablesToExport) {
    const raw =
      (await loader.tryGetFileContents(`${tr.path}/${name}.datc64`)) ??
      (await loader.tryGetFileContents(`Data/Balance/${name}.datc64`));
    if (!raw) {
      console.log(`Skipping missing table: ${tr.path}/${name}`);
      continue;
    }
    const datFile = readDatFile(".datc64", raw);
    const wantedCols = vendorCfg.tables.find((t) => t.name === name)?.columns;
    let headers = importHeaders(name, datFile);
    if (wantedCols) {
      headers = headers.filter((h) => wantedCols.includes(h.name));
    }
    const rows = exportAllRows(headers, datFile);
    await fs.writeFile(path.join(dir, `${name}.json`), JSON.stringify(rows));
    console.log(`Exported ${tr.name}/${name}: ${rows.length} rows`);
  }
}

// 3. Also download Tencent public trade2 reference JSONs
const tradeDir = path.join(outDir, "trade_cn");
await fs.mkdir(tradeDir, { recursive: true });
for (const ep of ["leagues", "stats", "items", "static", "filters"]) {
  const r = await fetch(`https://poe.game.qq.com/api/trade2/data/${ep}`, {
    headers: { "user-agent": "Mozilla/5.0" },
  });
  const text = await r.text();
  await fs.writeFile(path.join(tradeDir, `${ep}.json`), text);
  console.log(`Fetched trade_cn/${ep}.json (${text.length} bytes)`);
}
console.log("DONE!");
