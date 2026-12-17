import { build } from "esbuild";
import { spawnSync } from "node:child_process";
await build({
  entryPoints: ["tests/projection.test.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: ".test-build/projection.test.mjs",
});
const result = spawnSync(
  process.execPath,
  ["--test", ".test-build/projection.test.mjs"],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;
