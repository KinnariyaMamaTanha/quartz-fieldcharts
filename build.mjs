import { build } from "esbuild";
import { writeFileSync } from "node:fs";
await build({
  entryPoints: ["chart.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "fieldcharts.js",
});
const result = await build({
  entryPoints: ["loader.ts"],
  bundle: true,
  minify: true,
  format: "iife",
  write: false,
});
writeFileSync("loader.json", JSON.stringify(result.outputFiles[0].text) + "\n");
