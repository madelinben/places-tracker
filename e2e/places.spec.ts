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
  await expect(page.getByRole("region", { name: "Places" }).getByText("Mystery Guides")).toHaveCount(0);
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
  // "Not done" is on by default, so the ticked guide drops off the list
  await expect(page.getByText(CHESTER)).toHaveCount(0);

  await page.reload();
  await openTab(page, "Places");
  await expect(packCard(page, "Mystery Guides")).toContainText("1/35");

  await page.getByRole("checkbox", { name: "Not done" }).uncheck();
  await page.getByRole("searchbox", { name: "Search places" }).fill("Chester:");
  await page.getByRole("button", { name: `${CHESTER}: completed` }).click();
  await expect(packCard(page, "Mystery Guides")).toContainText("0/35");
});

test("ticking a place marks it visited", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search places" }).fill("Little Moreton Hall");
  await page.getByRole("button", { name: "Little Moreton Hall: not visited" }).click();
  await expectDone(page, "National Trust", 1);
});

test("turning a pack off hides its places from the list", async ({ page }) => {
  await expectDone(page, "National Trust", 0);
  await page.getByRole("searchbox", { name: "Search places" }).fill("Little Moreton");
  const hall = page.getByText("Little Moreton Hall", { exact: true });
  await expect(hall).toBeVisible();
  await packCard(page, "National Trust").click();
  await expect(packCard(page, "National Trust")).toHaveAttribute("aria-pressed", "false");
  await expect(hall).toHaveCount(0);
  await packCard(page, "National Trust").click();
  await expect(hall).toBeVisible();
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
