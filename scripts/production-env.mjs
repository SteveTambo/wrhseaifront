import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";
import { PRODUCTION_ENV_DEFAULTS } from "./public-build-config.mjs";

export function loadProductionEnv(
  root = process.cwd(),
  inherited = process.env,
) {
  const path = resolve(root, ".env.production");
  const fileEnv = existsSync(path) ? parse(readFileSync(path)) : {};
  const allowEnvironmentOverrides =
    inherited.WRHSE_PRODUCTION_CONFIG_OVERRIDES === "true" ||
    inherited.CF_PAGES === "1" ||
    inherited.CF_PAGES === "true";
  const releaseEnv = allowEnvironmentOverrides
    ? Object.fromEntries(
        Object.entries(inherited).filter(
          ([key]) => key.startsWith("VITE_") || key === "USDC_TO_HBX_RATE",
        ),
      )
    : {};
  return { ...PRODUCTION_ENV_DEFAULTS, ...fileEnv, ...releaseEnv };
}
