import assert from "node:assert/strict";
import { test } from "node:test";
import mystery from "../data/mystery.json" with { type: "json" };
import { autoMatchable, coverUrl, isList, type Place, splitName } from "./places.ts";

const at = (id: string, pack: Place["pack"]): Place => ({ id, pack, name: id, lat: 53, lng: -2 });

test("list packs are hand-ticked only, so imports and check-in skip them", () => {
  const places = [at("nt:1", "nt"), at("mystery:chester", "mystery"), at("town:1", "town")];
  assert.equal(isList(places[1]), true);
  assert.deepEqual(
    autoMatchable(places).map((p) => p.id),
    ["nt:1", "town:1"]
  );
});

test("mystery guide rows have unique ids, a UK start point and a detail line", () => {
  const ids = new Set<string>();
  for (const [id, name, lat, lng, url, detail, image] of mystery as [
    string,
    string,
    number,
    number,
    string,
    string,
    string,
  ][]) {
    assert.ok(!ids.has(id), id);
    ids.add(id);
    assert.ok(lat > 49.8 && lat < 60.9 && lng > -8.7 && lng < 1.8, `${name} outside UK`);
    assert.match(url, /^https:\/\/www\.mysteryguides\.co\.uk\/products\//);
    assert.match(detail, /^Starts at /);
    assert.match(image, /^(files|products)\/[^/?]+\.(png|jpg|webp)\?v=\d+$/, `${id} cover`);
  }
});

test("cover links ask the image host for a width; names split into city and title", () => {
  assert.equal(
    coverUrl("files/Chester_CROPPED.png?v=1", 240),
    "https://cdn.shopify.com/s/files/1/0560/9363/8840/files/Chester_CROPPED.png?v=1&width=240"
  );
  assert.equal(coverUrl("files/a.png", 100).endsWith("a.png?width=100"), true);
  assert.deepEqual(splitName("Chester: The Missing 9th Legion"), {
    city: "Chester",
    title: "The Missing 9th Legion",
  });
  assert.deepEqual(splitName("Bath"), { city: "Bath", title: "" });
});
