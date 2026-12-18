// Copies the website files into www/, the folder the phone apps are built from.
import { cpSync, rmSync, mkdirSync } from "node:fs";

const files = ["index.html", "styles.css", "manifest.webmanifest", "sw.js", "js", "icons"];
rmSync("www", { recursive: true, force: true });
mkdirSync("www");
for (const f of files) cpSync(f, `www/${f}`, { recursive: true });
console.log("Copied the app into www/");
