// Bundles the 3D engine into one offline HTML file: npm run build:chart3d
const { buildSync } = require("esbuild");
const { readFileSync, writeFileSync } = require("fs");
const { join } = require("path");

const { outputFiles } = buildSync({
  entryPoints: [join(__dirname, "main.ts")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  // The oldest system WebViews the app meets: iOS 15.1, Chrome 90 on Android.
  target: ["safari15", "chrome90"],
  legalComments: "none",
  // Keeps the licence notice of three, which the bundle contains.
  banner: { js: "/* three.js, MIT licence, (c) three.js authors */" },
});
const script = outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const page = readFileSync(join(__dirname, "page.html"), "utf8");
const file = join(__dirname, "..", "chart3d.html");
writeFileSync(
  file,
  page.replace("/*SCRIPT*/", () => script),
);
console.log(`${file}: ${(script.length / 1024).toFixed(0)} KB of script`);
