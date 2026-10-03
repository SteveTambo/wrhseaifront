import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const marker = "WRHSE_GHSA_vfj7_DEPTH_GUARD";
const guard = `if (depth > 128) throw new RangeError('${marker}: nesting exceeds 128');`;
const changes = {
  "parse.js": [
    [
      "stack.push(block);",
      `if (stack.length > 128) throw new RangeError('${marker}: nesting exceeds 128');\n      stack.push(block);`,
    ],
  ],
  "compile.js": [
    [
      "const walk = (node, parent = {}) => {",
      `const walk = (node, parent = {}, depth = 0) => {\n    ${guard}`,
    ],
    ["walk(child, node)", "walk(child, node, depth + 1)"],
  ],
  "expand.js": [
    [
      "const walk = (node, parent = {}) => {",
      `const walk = (node, parent = {}, depth = 0) => {\n    ${guard}`,
    ],
    ["walk(child, node)", "walk(child, node, depth + 1)"],
  ],
  "stringify.js": [
    [
      "const stringify = (node, parent = {}) => {",
      `const stringify = (node, parent = {}, depth = 0) => {\n    ${guard}`,
    ],
    ["stringify(child)", "stringify(child, undefined, depth + 1)"],
  ],
};

export function verifyBracesMitigation() {
  const directory = path.dirname(require.resolve("braces/package.json"));
  if (
    JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"))
      .version !== "3.0.3"
  ) {
    throw new Error(
      "Review the local braces mitigation against the newly installed version.",
    );
  }
  for (const [name, replacements] of Object.entries(changes)) {
    const source = fs.readFileSync(path.join(directory, "lib", name), "utf8");
    if (replacements.some(([, patched]) => !source.includes(patched))) {
      throw new Error(
        `braces/${name} depth mitigation is missing. Run npm run patch:dependencies.`,
      );
    }
  }
  // Exercise the real transitive package, not a copy of the guard.
  const braces = require("braces");
  if (braces.expand("{a,b}/{1,2}").join(",") !== "a/1,a/2,b/1,b/2")
    throw new Error("braces normal expansion regression");
  for (const input of [
    "{".repeat(1000) + "a,b" + "}".repeat(1000),
    "(".repeat(1000) + "x" + ")".repeat(1000),
  ]) {
    try {
      braces(input);
      throw new Error("Deep patterns were not rejected");
    } catch (error) {
      if (!error.message.includes(marker)) throw error;
    }
  }
  for (const operation of [braces.compile, braces.expand, braces.stringify]) {
    let ast = { type: "text", value: "x" };
    for (let depth = 0; depth < 1000; depth++)
      ast = { type: "root", nodes: [ast] };
    try {
      operation(ast);
      throw new Error("Deep AST was not rejected");
    } catch (error) {
      if (!error.message.includes(marker)) throw error;
    }
  }
}

function patch() {
  const directory = path.dirname(require.resolve("braces/package.json"));
  for (const [name, replacements] of Object.entries(changes)) {
    const filename = path.join(directory, "lib", name);
    let source = fs.readFileSync(filename, "utf8");
    if (!source.includes(marker)) {
      for (const [original, patched] of replacements) {
        if (!source.includes(original))
          throw new Error(
            `Unexpected braces/${name}; review the mitigation before installing.`,
          );
        source = source.replaceAll(original, patched);
      }
      fs.writeFileSync(filename, source);
    }
  }
  verifyBracesMitigation();
  console.log(
    "braces 3.0.3: local depth mitigation verified (upstream remains unpatched).",
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  patch();
