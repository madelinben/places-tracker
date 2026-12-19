import {
  expect,
  expectDone,
  hasWebGL,
  nav,
  openTab,
  packCard,
  serveCovers,
  stubMapStyle,
  test,
} from "./fixtures.ts";

const CHESTER = "Chester: The Missing 9th Legion";

test.describe("the Mystery Guides list", () => {
  test.beforeEach(async ({ page }) => {
    await serveCovers(page);
    await page.goto("./#/places");
    await packCard(page, "Mystery Guides").click();
  });

  const list = (page: import("@playwright/test").Page) =>
    page.getByRole("region", { name: "Mystery Guides list" });

  test("opens from the Places tab with a link, a count and all 35 covers", async ({ page }) => {
    await expect(page).toHaveURL(/#\/list\/mystery$/);
    await expect(list(page).getByTestId("guide-count")).toHaveText("0 of 35 completed");
    await expect(list(page).getByRole("listitem")).toHaveCount(35);
    const cover = list(page).getByRole("img", { name: `Cover of ${CHESTER}` });
    await expect(cover).toHaveAttribute(
      "src",
      /^https:\/\/cdn\.shopify\.com\/s\/files\/.*Chester_CROPPED\.png\?v=\d+&width=\d+$/
    );
    await expect(cover).toHaveJSProperty("complete", true);
    // The tile says where the walk starts
    const tile = list(page).getByRole("listitem").filter({ hasText: "The Missing 9th Legion" });
    await expect(tile).toContainText("Starts at Roman Amphitheatre");
  });

  test("a guide is completed from its tile, kept after a reload, and shown in the Places count", async ({
    page,
  }) => {
    await list(page).getByRole("button", { name: `${CHESTER}: not completed` }).click();
    await expect(list(page).getByTestId("guide-count")).toHaveText("1 of 35 completed");
    await expect(list(page).getByText(/^Completed \d{4}-\d{2}-\d{2}$/)).toBeVisible();

    await page.reload(); // the link reopens the list
    await expect(list(page).getByTestId("guide-count")).toHaveText("1 of 35 completed");

    await list(page).getByRole("button", { name: "All lists" }).click();
    await expect(page).toHaveURL(/#\/places$/);
    await expectDone(page, "Mystery Guides", 1);
  });

  test("filter by To do and Done, and search by city", async ({ page }) => {
    await list(page).getByRole("button", { name: `${CHESTER}: not completed` }).click();
    const tiles = list(page).getByRole("listitem");

    await list(page).getByRole("button", { name: "Done", exact: true }).click();
    await expect(tiles).toHaveCount(1);
    await expect(tiles.first()).toContainText("Chester");

    await list(page).getByRole("button", { name: "To do", exact: true }).click();
    await expect(tiles).toHaveCount(34);

    await list(page).getByRole("button", { name: "All", exact: true }).click();
    await list(page).getByRole("searchbox", { name: "Search guides" }).fill("london");
    await expect(tiles).toHaveCount(4);
    await list(page).getByRole("searchbox", { name: "Search guides" }).fill("zzzz");
    await expect(list(page).getByText("No guides match.")).toBeVisible();
  });

  test("Show on map opens the guide's sheet with its cover, even when its pins were hidden", async ({
    page,
  }) => {
    await list(page).getByRole("checkbox", { name: "Show on map" }).uncheck();
    await list(page).getByRole("button", { name: `Show ${CHESTER} on the map` }).click();
    await expect(nav(page).getByRole("button", { name: "Map", exact: true })).toHaveAttribute(
      "aria-current",
      "page"
    );
    const sheet = page.getByRole("region", { name: CHESTER });
    await expect(sheet.getByRole("img", { name: `Cover of ${CHESTER}` })).toBeVisible();
    await expect(sheet.getByText("Starts at Roman Amphitheatre")).toBeVisible();
    await sheet.getByRole("button", { name: "Mark completed" }).click();

    // The list's pins were switched back on
    await openTab(page, "Places");
    await packCard(page, "Mystery Guides").click();
    await expect(list(page).getByRole("checkbox", { name: "Show on map" })).toBeChecked();
    await expect(list(page).getByTestId("guide-count")).toHaveText("1 of 35 completed");
  });
});

test("when a cover cannot load, the tile still works", async ({ page }) => {
  // serveCovers is not used: every outside request, covers included, is refused
  await page.goto("./#/list/mystery");
  const list = page.getByRole("region", { name: "Mystery Guides list" });
  // Covers load lazily, so only the tiles on screen have tried (and failed) so far
  await expect(list.getByTestId("cover-fallback").first()).toBeVisible();
  await expect(list.getByRole("img")).toHaveCount(35 - (await list.getByTestId("cover-fallback").count()));
  await list.getByRole("button", { name: "Chester: The Missing 9th Legion: not completed" }).click();
  await expect(list.getByTestId("guide-count")).toHaveText("1 of 35 completed");
});

test("every guide is a pin on the map, and completed ones are marked", async ({ page }) => {
  await page.goto("./");
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL, so no map to check");
  await stubMapStyle(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "places-tracker",
      JSON.stringify({
        visited: { "mystery:chester": { date: "2026-12-19", via: "manual" } },
        theme: "cartoon",
        detail: "medium",
      })
    );
  });
  await page.reload();
  const map = page.getByRole("application", { name: /Map of places/ });
  await expect(map).toHaveAttribute("data-guides", "35", { timeout: 20_000 });
  await expect(map).toHaveAttribute("data-guides-done", "1");
  // The map has drawn them: UK-wide view, so nearly all 35 are in frame (not just loaded)
  // On failure the received object shows what the map is doing (idles, features in source, in view)
  const read = () => map.evaluate((el) => ({ ...(el as HTMLElement).dataset }));
  const deadline = Date.now() + 20_000;
  let d = await read();
  while (Number(d.guidesRendered ?? 0) < 30 && Date.now() < deadline) {
    await page.waitForTimeout(500);
    d = await read();
  }
  // A failure prints the map's own diagnostics (idles, features in source, in view)
  expect(Number(d.guidesRendered ?? 0), `map diagnostics: ${JSON.stringify(d)}`).toBeGreaterThanOrEqual(30);
});
