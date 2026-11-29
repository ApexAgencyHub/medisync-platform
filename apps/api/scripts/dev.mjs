import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const tscBin = require.resolve("typescript/bin/tsc");
const rootEnvPath = path.resolve("../../.env");

function copyMigrations() {
  fs.cpSync("src/shared/db/migrations", "dist/shared/db/migrations", {
    recursive: true,
  });
}

function runInitialBuild() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tscBin, "-p", "tsconfig.build.json"], {
      stdio: "inherit",
    });
    child.on("exit", (code) => {
      if (code === 0) {
        copyMigrations();
        resolve();
      } else {
        reject(new Error(`Initial TypeScript build exited with code ${code ?? 1}`));
      }
    });
    child.on("error", reject);
  });
}

await runInitialBuild();

const tscWatch = spawn(
  process.execPath,
  [tscBin, "-p", "tsconfig.build.json", "--watch", "--preserveWatchOutput"],
  { stdio: "inherit" },
);

const nodeArgs = [];
if (fs.existsSync(rootEnvPath)) {
  nodeArgs.push(`--env-file=${rootEnvPath}`);
}
nodeArgs.push("--watch", "dist/main.js");

const apiProc = spawn(process.execPath, nodeArgs, { stdio: "inherit" });

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of [apiProc, tscWatch]) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

apiProc.on("exit", (code) => {
  shutdown("SIGTERM");
  process.exit(code ?? 0);
});
