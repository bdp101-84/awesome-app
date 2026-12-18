// Creates the ios/ or android/ project the first time only.
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";

const platform = process.argv[2];
if (!existsSync(platform)) execSync(`npx cap add ${platform}`, { stdio: "inherit" });
