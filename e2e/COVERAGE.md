# E2E coverage

Run against the production build at desktop and 375 px mobile widths (see `playwright.config.ts`),
offline: map tiles and every other outside request are blocked, and each test starts with empty storage.
Every journey below has at least one test; a change that breaks one fails CI.

| Journey | Spec |
|---|---|
| App loads on the Map tab with title, map and "I'm here"; every tab opens and fits a phone screen; disclaimer | `app-shell.spec.ts` |
| Every pack loads with a count; Mystery Guides sits under Lists | `places.spec.ts` |
| Find a guide by city, see its start point; tick it, reload, untick | `places.spec.ts` |
| Tick a place; turn a pack off and on; Where next? sorts nearest first | `places.spec.ts` |
| "I'm here" checks in at a place; at a guide's start it ticks the nearby place, never the guide; no location access explained | `checkin.spec.ts` |
| Road trip: stops between two towns, show route on map, unknown town, stops slider | `trip.spec.ts` |
| Timeline import (phone and old Takeout formats): preview, add, cancel, wrong file; list items never imported | `import.spec.ts` |
| Backup download then restore on a fresh device; bad backup refused; map style and detail remembered | `data.spec.ts` |

Not covered yet: tapping a pin on the map to open its sheet (the pins are drawn on a WebGL canvas, not in the
page), how the map looks in each theme (tiles are blocked), and photo import (needs JPEGs with location tags).
