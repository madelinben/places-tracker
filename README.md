# UK Places Tracker

Mobile-first single-page map and checklist of UK places you have visited.

- Packs: National Trust, English Heritage, Cadw, Historic Environment Scotland, National Trust for Scotland, RHS gardens, RSPB reserves, Wildlife Trusts, Woodland Trust, museums, and the largest UK towns and cities
- Tracker: tick visits, add a note and rating, keep a wishlist, mark which trusts you are a member of
- Map with cartoon, Go-style, Los Santos and classic themes, plus a detail level (simple, balanced, detailed)
- Import visits from a Google Maps Timeline export (guided, on-device), from photo location tags, or tap "I'm here"
- Where next: nearest places you have not visited
- Trip planner: saved trips with any number of waypoints (towns, places, your location), suggested stops along a straight-line corridor (wishlist and member packs rank higher), route-ordered stops, day split, numbered map markers, Google Maps links, GPX and text itinerary export, "trip done" marks stops visited. No road routing yet: swap in OSRM at the `ponytail:` note in `src/lib/trip.ts`
- Data stays in the browser (localStorage). Download a backup file and restore it on any device.
- No API keys, no sign-in, no server. The Timeline file and photos are read in the browser and never uploaded.

Not affiliated with the National Trust, English Heritage or the RHS.

## Data

`pnpm data:update` snapshots each pack into `src/data/*.json` (`[id, name, lat, lng, website?]`):

| Pack | Source |
|---|---|
| National Trust, English Heritage | Wikidata (CC0) merged with OpenStreetMap (ODbL); cafes and car parks filtered out |
| Museums | Wikidata (CC0) |
| Towns and cities | OpenStreetMap: city, or town with population of 60,000+ |
| Cadw, HES, NTS, RSPB, Woodland Trust | Wikidata merged with OpenStreetMap `operator` tags |
| Wildlife Trusts | OpenStreetMap nature reserves operated by a "Wildlife Trust" |
| RHS gardens | curated list of the five RHS gardens |

Coverage is best effort: sites missing from Wikidata and OSM will be missing here. Public Overpass servers
ask automated use to stay small, so refresh rarely (`node scripts/build-data.ts nt eh` for single packs).
Place data © OpenStreetMap contributors where OSM-sourced.

## Ships two ways, from the same `src/`

| Target | How |
|---|---|
| **GitHub Pages** | `pnpm build:demo` builds `demo/` into `docs/` (Pages source: `main` / `/docs`) |
| **get-out-there** (Cloudflare) | workspace package `@get-out-there/places-tracker` (`PlacesTrackerApp`) |

```bash
pnpm install
pnpm dev          # http://localhost:3115/places-tracker/
pnpm test         # logic unit tests
pnpm ts-check
pnpm build:demo
```

Package rules: no router/auth/app imports; Tailwind default palette only; host must `@source` this folder.
Peer deps: react, react-dom, lucide-react, maplibre-gl. Host hook: `<PlacesTrackerApp beforeExport={gate} />`.

## Map themes

`src/lib/mapTheme.ts` recolours the OpenFreeMap "liberty" style at runtime and hides layers by detail level.
`MapThemePicker` only needs that file, so other tools can reuse both.

## Google data: what is and is not possible

Timeline now lives on the phone and has no web API, so there is no sign-in route to read it. The
Import tab walks through Export Timeline data on Android and iPhone, then reads `Timeline.json` locally.
Only stops (not routes) are used. Cross-device sync via Google Drive would need an OAuth client ID (not built).
