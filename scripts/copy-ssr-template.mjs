import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const source = path.resolve("dist/index.html");
const target = path.resolve("dist/ssr-template.html");

if (!existsSync(source)) {
  throw new Error(
    "SSR template copy requires dist/index.html. Run after the client build.",
  );
}

copyFileSync(source, target);
