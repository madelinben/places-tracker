import assert from "node:assert/strict";
import test from "node:test";
import { daysSince, newestDate } from "./state.ts";

test("import dates: newest stop and days since", () => {
  assert.equal(newestDate([{ date: "2026-01-02" }, { date: "" }, { date: "2026-03-01" }]), "2026-03-01");
  assert.equal(newestDate([]), "");
  assert.equal(daysSince("2026-11-19", new Date("2026-12-19T15:00:00Z")), 30);
  assert.equal(daysSince("not a date"), 0);
});
