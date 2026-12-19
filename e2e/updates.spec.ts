import { AT, expect, openTab, test, timelineFile } from "./fixtures.ts";

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

test("each phone gets its own export steps and a link into Google Maps", async ({ page }) => {
  await page.goto("./#/import");
  const tl = page.getByRole("region", { name: "Import Google Maps visits" });
  const steps = tl.getByRole("list", { name: "Export steps" });

  await tl.getByRole("button", { name: "Android" }).click();
  await expect(steps).toContainText("Location services, Timeline, then Export Timeline data");
  await expect(tl.getByRole("link", { name: "Open Timeline in Google Maps" })).toHaveAttribute(
    "href",
    /^intent:\/\/www\.google\.com\/maps\/timeline#Intent;.*package=com\.google\.android\.apps\.maps;/
  );

  await tl.getByRole("button", { name: "iPhone" }).click();
  await expect(steps).toContainText("Personal content, then Export Timeline data");
  await expect(tl.getByRole("link", { name: "Open Google Maps" })).toHaveAttribute(
    "href",
    "comgooglemaps://"
  );

  await tl.getByRole("button", { name: "Computer" }).click();
  await expect(steps).toContainText("Open this page on your phone");
  await expect(tl.getByRole("link")).toHaveCount(0);
});

test("an import is remembered, and importing the same file again adds nothing", async ({ page }) => {
  await page.goto("./#/import");
  const guide = page.getByRole("region", { name: "Keeping it up to date" });
  await expect(guide).toContainText("No imports yet.");

  const file = timelineFile([
    { ...AT.littleMoreton, date: "2026-06-01" },
    { ...AT.speke, date: "2026-07-14" },
  ]);
  await page.getByLabel("Choose Timeline.json").setInputFiles(file);
  await page.getByRole("button", { name: "Add them" }).click();
  await expect(guide).toContainText(
    "Last import today from Google Maps Timeline: 2 stops, 2 new places. Covers visits up to 2026-07-14."
  );

  // Next month's export has the same history plus more: the old visits are skipped
  await page.reload();
  await openTab(page, "Import");
  await page.getByLabel("Choose Timeline.json").setInputFiles(file);
  await expect(page.getByText("Nothing new. Already ticked, or no stops matched a place.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add them" })).toBeDisabled();
});

test("a month after the last import, a reminder links to the Import tab", async ({ page }) => {
  await page.addInitScript((at) => {
    localStorage.setItem(
      "places-tracker",
      JSON.stringify({
        visited: { "nt:Q2943130": { date: "2026-06-01", via: "timeline" } },
        theme: "cartoon",
        detail: "medium",
        lastImport: { at, via: "timeline", stops: 1, added: 1, upTo: "2026-06-01" },
      })
    );
  }, daysAgo(40));
  await page.goto("./");
  const reminder = page.getByRole("region", { name: "Update reminder" });
  await expect(reminder).toContainText("Last import was 40 days ago.");
  await reminder.getByRole("button", { name: "Update now" }).click();
  await expect(page).toHaveURL(/#\/import$/);
  await expect(page.getByRole("region", { name: "Keeping it up to date" })).toContainText(
    "Time for a fresh export."
  );
  await expect(reminder).toHaveCount(0);

  await openTab(page, "Places");
  await page.getByRole("button", { name: "Hide reminder" }).click();
  await expect(reminder).toHaveCount(0);
});

test("no reminder when the last import is recent", async ({ page }) => {
  await page.addInitScript((at) => {
    localStorage.setItem(
      "places-tracker",
      JSON.stringify({
        visited: {},
        theme: "cartoon",
        detail: "medium",
        lastImport: { at, via: "timeline", stops: 0, added: 0, upTo: "" },
      })
    );
  }, daysAgo(3));
  await page.goto("./");
  await expect(page.getByRole("application", { name: /Map of places/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Update reminder" })).toHaveCount(0);
});
