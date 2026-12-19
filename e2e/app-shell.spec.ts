import { expect, nav, noSidewaysScroll, openTab, test } from "./fixtures.ts";

test("loads with the map tab open and the app title", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle("UK Places Tracker");
  await expect(page.getByRole("heading", { level: 1, name: "UK Places Tracker" })).toBeVisible();
  await expect(nav(page).getByRole("button", { name: "Map" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("application", { name: /Map of places/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "I'm here" })).toBeVisible();
});

for (const tab of ["Places", "Trip", "Import", "Map"] as const) {
  test(`the ${tab} tab opens and fits the screen`, async ({ page }) => {
    await page.goto("./");
    await openTab(page, tab);
    await noSidewaysScroll(page);
  });
}

test("shows the attribution and disclaimer on list tabs", async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Places");
  await expect(page.getByText(/Not affiliated with .*Mystery Guides/)).toBeVisible();
});
