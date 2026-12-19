import { expect, hasWebGL, openTab, packCard, stubMapStyle, test } from "./fixtures.ts";

const filtersButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /^Filters/ });
const panel = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Map filters" });

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("the Filters button opens an overlay listing every kind of pin with its count", async ({
  page,
}) => {
  await expect(panel(page)).toHaveCount(0);
  await filtersButton(page).click();
  await expect(filtersButton(page)).toHaveAttribute("aria-expanded", "true");
  for (const label of [
    "National Trust",
    "English Heritage",
    "RHS Gardens",
    "Museums",
    "Towns & cities",
    "Mystery Guides",
  ])
    await expect(panel(page).getByRole("button", { name: new RegExp(`^${label}\\s*\\d+/[1-9]`) })).toBeVisible();
  // Museums start switched off, which the button shows
  await expect(panel(page).getByRole("button", { name: /^Museums/ })).toHaveAttribute("aria-pressed", "false");
  await expect(filtersButton(page)).toContainText("1");
  await filtersButton(page).click();
  await expect(panel(page)).toHaveCount(0);
});

test("All off and All on switch every kind of pin, and the badge counts what is hidden", async ({
  page,
}) => {
  await filtersButton(page).click();
  await panel(page).getByRole("button", { name: "All off" }).click();
  await expect(filtersButton(page)).toContainText("6");
  for (const b of await panel(page).getByRole("listitem").getByRole("button").all())
    await expect(b).toHaveAttribute("aria-pressed", "false");
  await panel(page).getByRole("button", { name: "All on" }).click();
  await expect(filtersButton(page)).not.toContainText(/\d/);
});

test("switching a kind off on the map also hides it from the Places list", async ({ page }) => {
  await filtersButton(page).click();
  await panel(page).getByRole("button", { name: /^National Trust/ }).click();
  await expect(panel(page).getByRole("button", { name: /^National Trust/ })).toHaveAttribute(
    "aria-pressed",
    "false"
  );
  await openTab(page, "Places");
  await expect(packCard(page, "National Trust")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("searchbox", { name: "Search places" }).fill("Little Moreton");
  await expect(page.getByText("Little Moreton Hall", { exact: true })).toHaveCount(0);
});

test("Done and To do show only ticked or unticked pins", async ({ page }) => {
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL, so no map to check");
  await stubMapStyle(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "places-tracker",
      JSON.stringify({
        visited: {
          "mystery:chester": { date: "2026-12-19", via: "manual" },
          "nt:Q2943130": { date: "2026-12-19", via: "manual" },
        },
        theme: "cartoon",
        detail: "medium",
      })
    );
  });
  await page.reload();
  const map = page.getByRole("application", { name: /Map of places/ });
  await expect(map).toHaveAttribute("data-guides", "35", { timeout: 20_000 });

  await filtersButton(page).click();
  await panel(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(map).toHaveAttribute("data-guides", "1");
  await expect(map).toHaveAttribute("data-pins", "1"); // the one National Trust place

  await panel(page).getByRole("button", { name: "To do", exact: true }).click();
  await expect(map).toHaveAttribute("data-guides", "34");

  await panel(page).getByRole("button", { name: "Mystery Guides" }).click();
  await expect(map).toHaveAttribute("data-guides", "0");
  await panel(page).getByRole("button", { name: "All", exact: true }).click();
  await expect(map).toHaveAttribute("data-guides", "0");
  await panel(page).getByRole("button", { name: "Mystery Guides" }).click();
  await expect(map).toHaveAttribute("data-guides", "35");
});
