import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const result = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  write: false,
});
const script = `/* ${read("node_modules/three/LICENSE")} */\n${result.outputFiles[0].text}`;
writeFileSync(
  "cube.html",
  read("src/view.html").replace(
    "<!-- bundle -->",
    () => `<script>${script}</script>`,
  ),
);
