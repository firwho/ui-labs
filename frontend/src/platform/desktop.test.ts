import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import {
  AuthorizeV1Download,
  CreatorMemberships,
  InstallV1Package,
  RedeemAccessCode,
} from "./desktop";
import worker from "../lib/worker.json";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke, isTauri: () => true }));

it("keeps all V1 command names and parameters in sync with Tauri and Go", async () => {
  const rust = readFileSync("../src-tauri/src/main.rs", "utf8");
  const go = readFileSync("../engine_main.go", "utf8");
  await CreatorMemberships(true);
  await RedeemAccessCode("UIL-TEST-1234");
  await AuthorizeV1Download("demo", "v1");
  await InstallV1Package("demo", "v1", "stable", "midnight");
  const calls = [
    ["CreatorMemberships", [true]],
    ["RedeemAccessCode", ["UIL-TEST-1234"]],
    ["AuthorizeV1Download", ["demo", "v1", "stable"]],
    ["InstallV1Package", ["demo", "v1", "stable", "midnight"]],
  ] as const;
  for (const [method, args] of calls) {
    expect(invoke).toHaveBeenCalledWith("engine_call", { method, args });
    expect(rust.split("let allowed = [")[1].split("];")[0]).toContain(
      '"' + method + '"',
    );
    expect(go).toContain('case "' + method + '":');
  }
});
it("loads the same Worker origin in the engine, WebView and catalog", () => {
  const script = readFileSync("../scripts/desktop.mjs", "utf8");
  expect(script).toContain("frontend/src/lib/worker.json");
  expect(script).toContain("main.authAPIURL=${origin}");
  expect(
    JSON.parse(
      readFileSync("../src-tauri/tauri.conf.json", "utf8"),
    ).app.security.csp.split(/[ ;]+/),
  ).toContain(worker.origin);
});
