import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist");
await cp("public", "dist", { recursive: true });
await build({
  entryPoints: { index: "src/index.tsx", popup: "src/popup.tsx" },
  bundle: true,
  minify: true,
  format: "iife",
  target: "chrome120",
  outdir: "dist",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "linked",
});
await cp("src/app.css", "dist/app.css");
const licenses = await Promise.all(
  ["react", "react-dom", "scheduler", "lucide-react"].map(async (name) => {
    return (
      name +
      "\n" +
      (await readFile("node_modules/" + name + "/LICENSE", "utf8"))
    );
  }),
);
await writeFile("dist/THIRD-PARTY-NOTICES.txt", licenses.join("\n\n"));
