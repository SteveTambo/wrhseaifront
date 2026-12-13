import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";

export function loadProductionEnv(
  root = process.cwd(),
  inherited = process.env,
) {
  const path = resolve(root, ".env.production");
  const fileEnv = existsSync(path) ? parse(readFileSync(path)) : {};
  const releaseEnv =
    inherited.WRHSE_PRODUCTION_CONFIG_OVERRIDES === "true" ? inherited : {};
  return { ...fileEnv, ...releaseEnv };
}
