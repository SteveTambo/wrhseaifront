// Runs between `vite build` and `cap sync`. Removes the web download of
// wrhse.apk from dist/, otherwise each native build would package the
// previous APK inside itself and grow every release.
import { rmSync, existsSync } from "node:fs";

const target = "dist/downloads";
if (existsSync(target)) {
  rmSync(target, { recursive: true, force: true });
  console.log(`Removed ${target} from the native build (web build keeps it).`);
}
