import { AT, expect, expectDone, openTab, packCard, placeDeviceAt, test } from "./fixtures.ts";

const CHESTER = "Chester: The Missing 9th Legion";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Places");
});

test("every pack loads with a count, and lists sit under their own heading", async ({ page }) => {
  for (const label of ["National Trust", "English Heritage", "RHS Gardens", "Museums", "Towns & cities"])
    await expectDone(page, label, 0);
  const lists = page.getByRole("region", { name: "Lists" });
  await expect(lists.getByRole("button", { name: /^Mystery Guides/ })).toContainText("0/35");
  // lists are not an organisation chip
  await expect(page.getByRole("region", { name: "Organisation" }).getByText("Mystery Guides")).toHaveCount(0);
});

test("a Mystery Guide is found by city and shows where it starts", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search places" }).fill("Chester:");
  await expect(page.getByText(CHESTER)).toBeVisible();
  await expect(page.getByText(/Starts at Roman Amphitheatre/)).toBeVisible();
});

test("ticking a guide completes it, survives a reload, and can be undone", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search places" }).fill("Chester:");
  await page.getByRole("button", { name: `${CHESTER}: not completed` }).click();
  await expect(packCard(page, "Mystery Guides")).toContainText("1/35");
  // a ticked row stays where it is, so it can be unticked again
  await expect(page.getByRole("button", { name: `${CHESTER}: completed` })).toBeVisible();

  await page.reload();
  await openTab(page, "Places");
  await expect(packCard(page, "Mystery Guides")).toContainText("1/35");

  await page.getByRole("searchbox", { name: "Search places" }).fill("Chester:");
  await page.getByRole("button", { name: `${CHESTER}: completed` }).click();
  await expect(packCard(page, "Mystery Guides")).toContainText("0/35");
});

test("ticking a place marks it visited and shows when", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search places" }).fill("Little Moreton Hall");
  await page.getByRole("button", { name: "Little Moreton Hall: not visited" }).click();
  await expectDone(page, "National Trust", 1);
  await expect(page.getByRole("button", { name: "Little Moreton Hall: visited" })).toContainText(/Visited \d+ \w+ \d{4}/);
});

test("choosing an organisation shows only its places, with its own progress", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search places" }).fill("Little Moreton");
  const hall = page.getByText("Little Moreton Hall", { exact: true });
  await expect(hall).toBeVisible();

  await packCard(page, "RHS Gardens").click();
  await expect(packCard(page, "RHS Gardens")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "RHS Gardens" })).toBeVisible();
  await expect(hall).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search places" })).toHaveAttribute("placeholder", "Search RHS Gardens");

  await packCard(page, "National Trust").click();
  await expect(hall).toBeVisible();
  await expect(page.getByTestId("scope-progress")).toContainText(/^0 of [1-9]\d* visited/);
});

test("Visited and To do split the list, and Clear empties the search", async ({ page }) => {
  await packCard(page, "National Trust").click();
  const search = page.getByRole("searchbox", { name: "Search places" });
  await search.fill("Little Moreton Hall");
  await page.getByRole("button", { name: "Little Moreton Hall: not visited" }).click();

  const show = page.getByRole("group", { name: "Show" });
  await show.getByRole("button", { name: "Visited" }).click();
  await expect(page.getByText("Little Moreton Hall", { exact: true })).toBeVisible();
  await show.getByRole("button", { name: "To do" }).click();
  await expect(page.getByText("Little Moreton Hall", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/No places match/)).toBeVisible();

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
});

test("a list card opens the list instead of switching the pack on or off", async ({ page }) => {
  await packCard(page, "Mystery Guides").click();
  await expect(page.getByRole("region", { name: "Mystery Guides list" })).toBeVisible();
});

test("Where next? sorts by distance from the device", async ({ page }) => {
  await placeDeviceAt(page, AT.littleMoreton);
  await page.getByRole("button", { name: "Where next?" }).click();
  await expect(page.getByText("Nearest first, from your location.")).toBeVisible();
  const first = page.getByRole("listitem").filter({ hasText: " km" }).first();
  await expect(first).toContainText("Little Moreton Hall");
  await expect(first).toContainText("0 km");
});
