import { expect, nav, openTab, test } from "./fixtures.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Trip");
});

test("suggests stops between two towns and shows the route on the map", async ({ page }) => {
  // Defaults to London to Chester
  const stops = page.getByRole("list", { name: "Suggested stops in order" });
  await expect(stops.getByRole("listitem").first()).toContainText(/^1\. /);
  await expect(stops.getByRole("listitem").first()).toContainText(/km from London/);
  await page.getByRole("button", { name: "Show route on map" }).click();
  await expect(nav(page).getByRole("button", { name: "Map" })).toHaveAttribute("aria-current", "page");
});

test("asks for towns from the suggestions when one is not recognised", async ({ page }) => {
  await page.getByRole("combobox", { name: "To", exact: true }).fill("Atlantis");
  await expect(page.getByText("Pick towns or cities from the suggestions.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show route on map" })).toHaveCount(0);
});

test("the stops slider limits how many stops are suggested", async ({ page }) => {
  const stops = page.getByRole("list", { name: "Suggested stops in order" }).getByRole("listitem");
  await expect(stops.first()).toBeVisible();
  await page.getByRole("slider", { name: /Stops:/ }).fill("1");
  await expect(stops).toHaveCount(1);
});
