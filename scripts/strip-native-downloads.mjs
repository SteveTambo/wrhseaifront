// Runs between `vite build` and `cap sync` in the cap:sync script.
//
// public/downloads/wrhse.apk exists so a *web* visitor can download the
// app (see Footer.jsx's downloadApkButton) -- it has no reason to also be
// inside the app's own native assets, since a running app doesn't need a
// copy of its own installer sitting in its WebView. But `cap sync` copies
// the whole dist/ directory verbatim into android/app/src/main/assets, so
// without this, every native build packages the previous wrhse.apk build
// into the new one as a web asset, growing without bound: apk build N+1
// contains apk build N, which already contained build N-1, and so on.
import { rmSync, existsSync } from "node:fs";

const target = "dist/downloads";
if (existsSync(target)) {
  rmSync(target, { recursive: true, force: true });
  console.log(`Removed ${target} from the native build (web build keeps it).`);
}
