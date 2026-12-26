import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { origin } = JSON.parse(readFileSync(resolve(root, "frontend/src/lib/worker.json"), "utf8"));
const config = JSON.parse(readFileSync(resolve(root, "src-tauri/tauri.conf.json"), "utf8"));
if (new URL(origin).protocol !== "https:" || new URL(origin).origin !== origin ||
    !config.app.security.csp.split(/[ ;]+/).includes(origin)) {
  throw new Error("Worker origin must be HTTPS and included in Tauri CSP");
}
const mode = process.argv[2] || "build";
const targetIndex = process.argv.indexOf("--target");
const host = `${process.arch === "arm64" ? "aarch64" : "x86_64"}-${process.platform === "win32" ? "pc-windows-msvc" : process.platform === "darwin" ? "apple-darwin" : "unknown-linux-gnu"}`;
const target = targetIndex >= 0 ? process.argv[targetIndex + 1] : host;
const os = target.includes("windows")
  ? "windows"
  : target.includes("darwin")
    ? "darwin"
    : "linux";
const arch = target.startsWith("aarch64") ? "arm64" : "amd64";
mkdirSync(resolve(root, "src-tauri/binaries"), { recursive: true });
const engine = resolve(
  root,
  `src-tauri/binaries/firwho-engine-${target}${os === "windows" ? ".exe" : ""}`,
);
function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run(
  "go",
  [
    "build",
    "-tags",
    "sidecar",
    "-trimpath",
    "-ldflags",
    `-s -w -X main.authAPIURL=${origin} -X main.discordClientID=1533801206781182073`,
    "-o",
    engine,
    ".",
  ],
  { ...process.env, GOOS: os, GOARCH: arch, CGO_ENABLED: "0" },
);
run(process.execPath, [
  resolve(root, "frontend/node_modules/@tauri-apps/cli/tauri.js"),
  mode,
  ...process.argv.slice(3),
]);
