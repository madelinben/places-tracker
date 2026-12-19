import { AT, expect, expectDone, openTab, placeDeviceAt, test } from "./fixtures.ts";

test("I'm here ticks the place you are at", async ({ page }) => {
  await placeDeviceAt(page, AT.littleMoreton);
  await page.goto("./");
  await page.getByRole("button", { name: "I'm here" }).click();
  await expect(page.getByText("Checked in at Little Moreton Hall.")).toBeVisible();
  await openTab(page, "Places");
  await expectDone(page, "National Trust", 1);
});

test("I'm here at a Mystery Guide start ticks the nearby place, never the guide", async ({ page }) => {
  await placeDeviceAt(page, AT.chesterAmphitheatre);
  await page.goto("./");
  await page.getByRole("button", { name: "I'm here" }).click();
  await expect(page.getByText("Checked in at Chester Roman Amphitheatre.")).toBeVisible();
  await openTab(page, "Places");
  await expectDone(page, "English Heritage", 1);
  await expectDone(page, "Mystery Guides", 0);
});

test("without location access, Where next? explains why", async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Places");
  await page.getByRole("button", { name: "Where next?" }).click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible();
});
