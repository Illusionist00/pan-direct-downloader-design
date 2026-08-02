import { rm } from "node:fs/promises";
import { build } from "esbuild";

await rm(new URL("../dist", import.meta.url), { force: true, recursive: true });

const common = {
  bundle: true,
  charset: "utf8",
  format: "iife",
  logLevel: "info",
  minify: false,
  sourcemap: false,
  target: "chrome120"
};

await Promise.all([
  build({
    ...common,
    entryPoints: ["src/page/quark-bridge.js"],
    outfile: "dist/quark-bridge.js"
  }),
  build({
    ...common,
    entryPoints: ["src/page/baidu-bridge.js"],
    outfile: "dist/baidu-bridge.js"
  }),
  build({
    ...common,
    entryPoints: ["src/content/content.js"],
    loader: { ".css": "text" },
    outfile: "dist/content.js"
  }),
  build({
    ...common,
    entryPoints: ["src/background/service-worker.js"],
    outfile: "dist/service-worker.js"
  }),
  build({
    ...common,
    entryPoints: ["src/page/baidu-oauth-capture.js"],
    outfile: "dist/baidu-oauth-capture.js"
  })
]);
