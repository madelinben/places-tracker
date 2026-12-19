import { expect, expectDone, nav, openTab, test } from "./fixtures.ts";

const current = (page: import("@playwright/test").Page, label: string) =>
  expect(nav(page).getByRole("button", { name: label, exact: true })).toHaveAttribute(
    "aria-current",
    "page"
  );

test("each tab has its own link", async ({ page }) => {
  for (const [hash, label] of [
    ["#/places", "Places"],
    ["#/trip", "Trip"],
    ["#/import", "Import"],
    ["#/map", "Map"],
  ] as const) {
    await page.goto(`./${hash}`);
    await current(page, label);
  }
});

test("unknown links open the map", async ({ page }) => {
  await page.goto("./#/nowhere");
  await current(page, "Map");
});

test("switching tabs updates the link, and Back goes to the previous tab", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveURL(/#\/map$/);
  await openTab(page, "Places");
  await expect(page).toHaveURL(/#\/places$/);
  await openTab(page, "Import");
  await page.goBack();
  await current(page, "Places");
});

test("a list link opens the list of covers", async ({ page }) => {
  await page.goto("./#/list/mystery");
  await current(page, "Places");
  await expect(page.getByRole("region", { name: "Mystery Guides list" })).toBeVisible();
  await page.goto("./#/list/nothing");
  await expect(page.getByRole("region", { name: /list$/ })).toHaveCount(0);
});

test("a search link opens Places with the search filled in", async ({ page }) => {
  await page.goto("./#/places?q=Chester%3A");
  await expect(page.getByRole("searchbox", { name: "Search places" })).toHaveValue("Chester:");
  await expect(page.getByText("Chester: The Missing 9th Legion")).toBeVisible();
});

test("a trip link opens Trip with both towns filled in", async ({ page }) => {
  await page.goto("./#/trip?from=York&to=Bath");
  await expect(page.getByRole("combobox", { name: "From", exact: true })).toHaveValue("York");
  await expect(page.getByRole("combobox", { name: "To", exact: true })).toHaveValue("Bath");
  await expect(
    page.getByRole("list", { name: "Suggested stops in order" }).getByRole("listitem").first()
  ).toContainText(/km from York/);
});

test("a place link opens that place on the map, ready to tick", async ({ page }) => {
  await page.goto("./#/place/mystery%3Achester");
  const sheet = page.getByRole("region", { name: "Chester: The Missing 9th Legion" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Starts at Roman Amphitheatre")).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Website" })).toHaveAttribute(
    "href",
    "https://www.mysteryguides.co.uk/products/chester"
  );
  await sheet.getByRole("button", { name: "Mark completed" }).click();
  await expect(sheet.getByRole("button", { name: "Completed (tap to undo)" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(/#\/map$/);
  await openTab(page, "Places");
  await expectDone(page, "Mystery Guides", 1);
});

test("Show on map from the list opens the place and gives it a link", async ({ page }) => {
  await page.goto("./#/places?q=Little%20Moreton");
  await page.getByRole("button", { name: "Show Little Moreton Hall on the map" }).click();
  await current(page, "Map");
  const sheet = page.getByRole("region", { name: "Little Moreton Hall" });
  await sheet.getByRole("button", { name: "Mark visited" }).click();
  await expect(sheet.getByText(/^Visited \d{4}-\d{2}-\d{2} \(manual\)$/)).toBeVisible();
  await expect(page).toHaveURL(/#\/place\/nt%3AQ2943130$/);
});

test("Share copies the place's link when there is no share sheet", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    // Desktop Chrome on Linux has no share sheet; make sure of it
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await page.goto("./#/place/mystery%3Ayork");
  const sheet = page.getByRole("region", { name: /^York: / });
  await sheet.getByRole("button", { name: "Share" }).click();
  await expect(sheet.getByText("Link copied.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\/places-tracker\/#\/place\/mystery%3Ayork$/);
});
