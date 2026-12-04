// Gera dist/: um index.html único (CSS e JS embutidos) + arquivos do app instalável.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";

const js = await build({
  entryPoints: ["src/app.js"], bundle: true, format: "esm", target: "es2022",
  minify: true, write: false, external: ["https://*"], legalComments: "none",
});
const css = await build({ entryPoints: ["src/styles.css"], bundle: true, minify: true, write: false, loader: { ".css": "css" } });
const code = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("src/index.html", "utf8")
  .replace("/*__CSS__*/", () => css.outputFiles[0].text)
  .replace("/*__JS__*/", () => code);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", html);
cpSync("public", "dist", { recursive: true });
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB`);
