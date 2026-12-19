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
| Links: every tab, unknown link, Back between tabs, search link, trip link, place link opens its sheet (tick, close), Show on map gives a place link, Share copies the link | `deep-links.spec.ts` |
| Export steps and Google Maps link per phone (Android, iPhone, computer); last import remembered; same file again adds nothing; reminder after 30 days links to Import and can be hidden | `updates.spec.ts` |
| Places tab: pick an organisation (own progress, scoped search), All / To do / Visited, Clear search, tick a place and see when, ticked rows stay put | `places.spec.ts` |
| Mystery Guides list: opens from the Places tab with a link, 35 covers with start points, complete from a tile and keep it across a reload, To do / Done filters and search, Show on map opens the sheet with its cover and switches the pins on, a cover that cannot load falls back; every guide is drawn on the map and completed ones are counted (map style stubbed; skipped without WebGL) | `guides.spec.ts` |
| Map filters overlay: lists each kind of pin with its count, All on / All off with a hidden-count badge, a kind switched off on the map is off in the Places list too, Done / To do show only ticked or unticked pins (skipped without WebGL) | `filters.spec.ts` |
| Backup download then restore on a fresh device; bad backup refused; map style and detail remembered | `data.spec.ts` |

Not covered yet: how the pins look and tapping one (the pins are drawn on a WebGL canvas; the pin layer, counts and the sheet are tested), tapping a pin on the map itself (the pins are drawn on a WebGL canvas; the sheet is tested via
place links), whether the Google Maps links open the app on a real phone, how the map looks in each theme (tiles are blocked), and photo import (needs JPEGs with location tags).
