import assert from "node:assert/strict";
import { test } from "node:test";
import { day, week } from "../src/fixtures";
import { receiptFooterLayout } from "../src/print";
import {
  project,
  filename,
  maxNames,
  emptySelection,
  selectSite,
} from "../src/projection";

test("fictional fixture arithmetic reconciles", () => {
  for (const period of [day, week]) {
    assert.equal(
      period.sites.reduce((sum, site) => sum + site.minutes, 0),
      period.total,
    );
    assert.equal(
      period.buckets.reduce((sum, value) => sum + value, 0),
      period.total,
    );
  }
  assert.equal(week.sites.length, 32);
});
test("default receipt includes numbers and no site names", () => {
  const result = project(day, emptySelection(), "portrait", true);
  assert.equal(result.mode, "receipt");
  if (result.mode !== "receipt") return;
  assert.deepEqual(result.rows, []);
  assert.equal(result.hiddenMinutes, 238);
  assert.equal(result.joke, undefined);
  assert.ok(!JSON.stringify(result).includes("youtube.com"));
});
test("explicit highlights pool remainder; approved joke disappears on hide", () => {
  let s = {
    ...emptySelection(),
    names: day.sites.slice(0, 3).map((site) => site.key),
    joke: true,
  };
  let result = project(day, s, "portrait", true);
  assert.equal(result.mode, "receipt");
  if (result.mode !== "receipt") return;
  assert.equal(result.rows.length, 3);
  assert.equal(result.hiddenMinutes, 64);
  assert.ok(result.joke);
  s = selectSite(s, "youtube.com", false);
  result = project(day, s, "portrait", true);
  if (result.mode !== "receipt") return;
  assert.equal(result.joke, undefined);
  assert.ok(!JSON.stringify(result).includes("youtube.com"));
  assert.equal(s.joke, false);
});
test("personality projection cannot carry period, stats or names", () => {
  const s = {
    ...emptySelection(),
    mode: "personality" as const,
    names: ["youtube.com"],
    joke: true,
  };
  const a = project(day, s, "portrait", true);
  const b = project(week, s, "story", false);
  assert.deepEqual(a, b);
  assert.deepEqual(Object.keys(a).sort(), ["character", "mode"]);
  assert.equal(filename(a), "internetreceipt-fictional-personality.png");
});
test("hidden input cannot alter public output, and caps refuse oversized selection", () => {
  const s = { ...emptySelection(), names: ["youtube.com"] };
  const changed = {
    ...day,
    sites: day.sites.map((site) =>
      site.key === "github.com" ? { ...site, key: "hidden.example" } : site,
    ),
  };
  assert.deepEqual(
    project(day, s, "portrait", true),
    project(changed, s, "portrait", true),
  );
  assert.equal(maxNames("square"), 4);
  assert.throws(() =>
    project(
      day,
      { ...s, names: day.sites.map((site) => site.key) },
      "square",
      true,
    ),
  );
  assert.equal(
    filename(project(day, s, "portrait", true)),
    "internetreceipt-fictional-2026-12-17-day.png",
  );
});

test("receipt footer has a separate privacy block and consistent line spacing", () => {
  for (const bottom of [1008, 1278, 1600]) {
    for (const count of [0, 1, 2]) {
      const layout = receiptFooterLayout(bottom, count);
      assert.equal(layout.supportingBaselines.length, count);
      assert.ok(layout.noteY - layout.ruleY >= 42);
      assert.ok(layout.sampleY - layout.noteY >= 44);
      for (const baseline of layout.supportingBaselines) {
        assert.ok(layout.ruleY - baseline >= 30);
      }
      if (count > 0) {
        assert.ok(layout.supportingBaselines[0] - layout.artEnd >= 36);
      }
      if (count === 2) {
        assert.ok(
          layout.supportingBaselines[1] - layout.supportingBaselines[0] >= 42,
        );
      }
    }
  }
});
