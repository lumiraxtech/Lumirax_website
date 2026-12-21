import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
test("正式模式在母系統 bridge 尚未接入時拒絕啟動，不退回開發工作階段", () => {
  const result = spawnSync(process.execPath, ["server/index.mjs", "--built"], {
    env: { ...process.env, STUDIO_MODE: "production" },
    encoding: "utf8",
    windowsHide: true,
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /正式母系統 bridge 尚未接入/);
});
