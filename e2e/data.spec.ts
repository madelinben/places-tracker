import { readFile } from "node:fs/promises";
import { expect, expectDone, openTab, test } from "./fixtures.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await openTab(page, "Import");
});

test("download a backup, then restore it on a fresh device", async ({ page, browser }) => {
  // Tick a guide so the backup has something in it
  await openTab(page, "Places");
  await page.getByRole("searchbox", { name: "Search places" }).fill("York:");
  await page.getByRole("button", { name: /^York: .*: not completed$/ }).click();
  await openTab(page, "Import");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download backup" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("places-tracker.json");
  const backup = JSON.parse(await readFile((await download.path()) as string, "utf8"));
  expect(Object.keys(backup.visited)).toEqual(["mystery:york"]);

  // A new browser context is an empty device
  const fresh = await browser.newPage();
  await fresh.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await fresh.goto(page.url());
  await openTab(fresh, "Import");
  const [chooser] = await Promise.all([
    fresh.waitForEvent("filechooser"),
    fresh.getByRole("button", { name: "Restore backup" }).click(),
  ]);
  await chooser.setFiles({
    name: "places-tracker.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(fresh.getByText("Backup restored.")).toBeVisible();
  await openTab(fresh, "Places");
  await expectDone(fresh, "Mystery Guides", 1);
  await fresh.close();
});

test("restoring a file that is not a backup is refused", async ({ page }) => {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Restore backup" }).click(),
  ]);
  await chooser.setFiles({
    name: "nope.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ nope: true })),
  });
  await expect(page.getByText("That file is not a backup from this app.")).toBeVisible();
});

test("map style and detail are remembered", async ({ page }) => {
  const style = page.getByRole("region", { name: "Map style" });
  await style.getByRole("button", { name: "Classic" }).click();
  await expect(style.getByRole("button", { name: "Classic" })).toHaveAttribute("aria-pressed", "true");
  const detail = style.getByRole("combobox", { name: "Detail" });
  const values = await detail.locator("option").evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
  const last = values[values.length - 1];
  await detail.selectOption(last);

  await page.reload();
  await openTab(page, "Import");
  await expect(style.getByRole("button", { name: "Classic" })).toHaveAttribute("aria-pressed", "true");
  await expect(detail).toHaveValue(last);
});
