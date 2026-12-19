import { AT, expect, expectDone, openTab, test, timelineFile } from "./fixtures.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Import");
});

test("a phone Timeline export ticks the places you stopped at, not list items", async ({ page }) => {
  await page.getByLabel("Choose Timeline.json").setInputFiles(
    timelineFile([
      { ...AT.littleMoreton, date: "2026-06-01" },
      { ...AT.speke, date: "2026-07-01" },
      { ...AT.chesterAmphitheatre, date: "2026-08-01" },
    ])
  );
  const preview = page.getByRole("region", { name: /new places found/ });
  await expect(preview.getByText("National Trust: 2")).toBeVisible();
  await expect(preview.getByText("English Heritage: 1")).toBeVisible();
  await expect(preview.getByText(/Mystery Guides/)).toHaveCount(0);
  await preview.getByRole("button", { name: "Add them" }).click();
  await expect(preview).toHaveCount(0);

  await openTab(page, "Places");
  await expectDone(page, "National Trust", 2);
  await expectDone(page, "English Heritage", 1);
  await expectDone(page, "Mystery Guides", 0);
});

test("an old Takeout Timeline file works too", async ({ page }) => {
  const timelineObjects = [
    {
      placeVisit: {
        location: { latitudeE7: AT.speke.lat * 1e7, longitudeE7: AT.speke.lng * 1e7 },
        duration: { startTimestamp: "2019-05-04T12:00:00Z" },
      },
    },
  ];
  await page.getByLabel("Choose Timeline.json").setInputFiles({
    name: "Takeout.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ timelineObjects })),
  });
  await page.getByRole("button", { name: "Add them" }).click();
  await openTab(page, "Places");
  await expectDone(page, "National Trust", 1);
});

test("cancelling the import changes nothing", async ({ page }) => {
  await page.getByLabel("Choose Timeline.json").setInputFiles(
    timelineFile([{ ...AT.littleMoreton, date: "2026-06-01" }])
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await openTab(page, "Places");
  await expectDone(page, "National Trust", 0);
});

test("a file that is not a Timeline export is explained", async ({ page }) => {
  await page.getByLabel("Choose Timeline.json").setInputFiles({
    name: "other.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ hello: "world" })),
  });
  await expect(page.getByText(/This is not a Timeline export/)).toBeVisible();
});
