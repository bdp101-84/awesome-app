// Copies the website files into www/, the folder the phone apps are built from,
// and adds the phone-only pieces (Capacitor and phone reminders).
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const files = ["index.html", "styles.css", "manifest.webmanifest", "js", "icons"];
rmSync("www", { recursive: true, force: true });
mkdirSync("www/vendor", { recursive: true });
for (const f of files) cpSync(f, `www/${f}`, { recursive: true });

cpSync("node_modules/@capacitor/core/dist/capacitor.js", "www/vendor/capacitor.js");
cpSync("node_modules/@capacitor/local-notifications/dist/plugin.js", "www/vendor/local-notifications.js");

const page = readFileSync("www/index.html", "utf8");
const tag = '<script src="js/viking.js"';
if (!page.includes(tag)) throw new Error("Could not find where to add the phone scripts in index.html");
writeFileSync("www/index.html", page.replace(tag,
  '<script src="vendor/capacitor.js"></script>\n  <script src="vendor/local-notifications.js"></script>\n  ' + tag));
console.log("Copied the app into www/");
