import { expect, type Page, test as base } from "@playwright/test";

/** Places that matter to the tests, from src/data. */
export const AT = {
  /** National Trust, nothing else within 1 km */
  littleMoreton: { lat: 53.12709, lng: -2.25181 },
  speke: { lat: 53.3367, lng: -2.87429 },
  /** Mystery Guides Chester start; English Heritage's amphitheatre is 60 m away */
  chesterAmphitheatre: { lat: 53.189, lng: -2.8862 },
};

/** Every test starts offline (no map tiles) with empty storage. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await use(page);
  },
});
export { expect };

export const nav = (page: Page) => page.getByRole("navigation", { name: "Places tracker" });

export async function openTab(page: Page, label: "Map" | "Places" | "Trip" | "Import") {
  await nav(page).getByRole("button", { name: label, exact: true }).click();
  await expect(nav(page).getByRole("button", { name: label, exact: true })).toHaveAttribute(
    "aria-current",
    "page"
  );
}

/** Progress card for a pack on the Places tab, e.g. "Mystery Guides" -> its button. */
export const packCard = (page: Page, label: string) =>
  page.getByRole("button", { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) });

/** Waits for the pack to load, then checks "done/total" on its card. */
export async function expectDone(page: Page, label: string, done: number) {
  await expect(packCard(page, label)).toContainText(new RegExp(`${done}/[1-9]\\d*`));
}

/** Pretend the device is at a place and has allowed location access. */
export async function placeDeviceAt(page: Page, at: { lat: number; lng: number }) {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: at.lat, longitude: at.lng });
}

/** Phone export (2024+) Timeline.json with one stop per point. */
export function timelineFile(stops: { lat: number; lng: number; date: string }[]) {
  const semanticSegments = stops.map((s) => ({
    startTime: `${s.date}T10:00:00.000+00:00`,
    visit: { topCandidate: { placeLocation: { latLng: `${s.lat}°, ${s.lng}°` } } },
  }));
  return {
    name: "Timeline.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ semanticSegments })),
  };
}

export async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
