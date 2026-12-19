# UK Places Tracker

Mobile-first single-page map and checklist of UK places you have visited.

- Packs: National Trust, English Heritage, RHS gardens, museums, and the largest UK towns and cities
- Lists: set lists you complete and tick off by hand, pinned where each one starts. First list:
  Mystery Guides (35 city treasure-hunt books). Imports and "I'm here" never tick a list item,
  because passing a start point is not the same as finishing the walk.
- Map with cartoon, Go-style, Los Santos and classic themes, plus a detail level (simple, balanced, detailed)
- Import visits from a Google Maps Timeline export (guided, on-device), from photo location tags, or tap "I'm here"
- Where next: nearest places you have not visited
- Road trip: pick two towns, get unvisited places along a straight-line corridor (haversine, bounding box, point-to-segment)
- Data stays in the browser (localStorage). Download a backup file and restore it on any device.
- No API keys, no sign-in, no server. The Timeline file and photos are read in the browser and never uploaded.

Not affiliated with the National Trust, English Heritage, the RHS or Mystery Guides.

## Links

The standalone site keeps the view in the URL, so any screen can be bookmarked or shared
(hosts opt in with `<PlacesTrackerApp syncUrl />`, so their own router is left alone):

| Link | Opens |
|---|---|
| `#/map`, `#/places`, `#/trip`, `#/import` | that tab |
| `#/places?q=Chester` | Places, searching for Chester |
| `#/trip?from=London&to=Chester` | Trip with both towns filled in |
| `#/list/mystery` | Places, with the Mystery Guides list open (covers to tick off) |
| `#/place/mystery%3Achester` | the map at that place, with its sheet open (the Share button copies this link) |

## Importing and keeping up to date

Google Maps Timeline is stored on the phone, with no API or web access, so imports start on the phone:

1. Import tab → pick Android, iPhone or Computer for the right steps. Android gets a link that opens Timeline in
   the Google Maps app; iPhone gets one that opens Google Maps. The export screen itself has no link:
   Android: Settings → Location → Location services → Timeline → Export Timeline data.
   iPhone: Google Maps → profile picture → Settings → Personal content → Export Timeline data.
2. Choose the saved `Timeline.json`, check the preview, Add them.
3. To update, export again and import the whole file: already-ticked places are skipped, hand-set dates are kept and
   nothing is unticked. The Import tab shows the last import and how far it covers; 30 days on, a reminder appears.
4. Other devices: Download backup, then Restore backup there.

## Data

`pnpm data:update` snapshots each pack into `src/data/*.json` (`[id, name, lat, lng, website?]`):

| Pack | Source |
|---|---|
| National Trust, English Heritage | Wikidata (CC0) merged with OpenStreetMap (ODbL); cafes and car parks filtered out |
| Museums | Wikidata (CC0) |
| Towns and cities | OpenStreetMap: city, or town with population of 60,000+ |
| RHS gardens | curated list of the five RHS gardens |
| Mystery Guides | curated: title and start point from each mysteryguides.co.uk product page; pins hand-placed (approximate) |

Open a list from its card on the Places tab: each guide is a cover with its start point, a tick and a Show on map
button. Guides are big teal dots on the map (never clustered), and completed ones turn green with a white centre. They are
drawn as plain circles, like the other pins. Lists are never ticked by imports or "I'm here". Covers are linked from
the shop's own image host (nothing is copied into this repo); if one cannot load, a plain tile stands in. The Mystery
Guides site has no logo image to use.

To add another list, give it a `kind: "list"` entry in `PACKS` (`src/lib/places.ts`), a loader, and a
curated block in `scripts/build-data.ts`. Rows can carry a 6th `detail` field (shown under the name).

Coverage is best effort: sites missing from Wikidata and OSM will be missing here. Public Overpass servers
ask automated use to stay small, so refresh rarely (`node scripts/build-data.ts nt eh` for single packs).
Place data © OpenStreetMap contributors where OSM-sourced.

## Ships two ways, from the same `src/`

| Target | How |
|---|---|
| **GitHub Pages** | every push to `main` builds `demo/` into `dist/` and publishes it to the `gh-pages` branch: https://madelinben.github.io/places-tracker/ |
| **get-out-there** (Cloudflare) | workspace package `@get-out-there/places-tracker` (`PlacesTrackerApp`) |

```bash
pnpm install
pnpm dev          # http://localhost:3115/places-tracker/
pnpm test         # logic unit tests
pnpm e2e          # end-to-end tests on the production build (first run: pnpm exec playwright install chromium)
pnpm ts-check
pnpm build:demo
```

Package rules: no router/auth/app imports; Tailwind default palette only; host must `@source` this folder.
Peer deps: react, react-dom, lucide-react, maplibre-gl. Host hook: `<PlacesTrackerApp beforeExport={gate} />`.

### GitHub Pages setup (once)

1. Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / `(root)`. The deploy workflow creates the
   branch on its first run. Until this is set the site still deploys (as an artifact) but PR previews are not served.
2. Settings → Actions → General → Workflow permissions: **Read and write**.

No API keys or secrets are needed: map tiles come from OpenFreeMap and all data is in the repo.

### PR previews

Every pull request from this repo is published by the *PR preview* workflow at
`https://madelinben.github.io/places-tracker/pr-preview/pr-<number>/`, with a link (and QR code for your phone)
posted on the PR. It updates on each push and is removed when the PR is closed (or labelled **no-preview**).

### Checks

The *Checks* workflow runs on every PR and push to `main`: type check, unit tests, then Playwright E2E tests
(desktop and 375 px). Journeys covered are listed in `e2e/COVERAGE.md`. On a PR it also refreshes
`pnpm-lock.yaml` if `package.json` changed and commits it back.

## Map themes

`src/lib/mapTheme.ts` recolours the OpenFreeMap "liberty" style at runtime and hides layers by detail level.
`MapThemePicker` only needs that file, so other tools can reuse both.

## Google data: what is and is not possible

Timeline now lives on the phone and has no web API, so there is no sign-in route to read it. The
Import tab walks through Export Timeline data on Android and iPhone, then reads `Timeline.json` locally.
Only stops (not routes) are used. Cross-device sync via Google Drive would need an OAuth client ID (not built).
