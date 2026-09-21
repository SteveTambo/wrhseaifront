import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const statusPath = path.resolve("dist", ".catalog-generation.json");

export function readCatalogGenerationStatus() {
  if (!existsSync(statusPath)) return {};
  try {
    return JSON.parse(readFileSync(statusPath, "utf-8"));
  } catch {
    return {};
  }
}

export function recordCatalogGeneration(name, details) {
  const status = readCatalogGenerationStatus();
  status[name] = { generatedAt: new Date().toISOString(), ...details };
  writeFileSync(statusPath, `${JSON.stringify(status, null, 2)}\n`);
}
