// Snapshots UK place packs into src/data/<pack>.json as [id, name, lat, lng, website?] rows.
// nt, eh: Wikidata (CC0) + OpenStreetMap (Overpass, ODbL). museum: Wikidata. town: OSM. rhs: curated.
// Run: pnpm data:update  (optionally with pack ids: node scripts/build-data.ts nt eh)
import { writeFileSync } from "node:fs";

type Row = (string | number)[];
const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
const only = process.argv.slice(2);
const wanted = (pack: string) => !only.length || only.includes(pack);
const UA = "places-tracker-data-build/0.1";

// ---- Wikidata ----
const WIKIDATA = "https://query.wikidata.org/sparql";
const select = (where: string) =>
  `SELECT ?m ?mLabel ?c ?site WHERE { ${where} ?m wdt:P625 ?c. OPTIONAL{?m wdt:P856 ?site} SERVICE wikibase:label{bd:serviceParam wikibase:language "en".} }`;
const operatedBy = (match: string) => select(`?o rdfs:label "${match}"@en. { ?m wdt:P127 ?o } UNION { ?m wdt:P137 ?o }`);
const WD = {
  nt: select("{ ?m wdt:P127 wd:Q333515 } UNION { ?m wdt:P137 wd:Q333515 }"),
  eh: operatedBy("English Heritage"),
  cadw: operatedBy("Cadw"),
  hes: operatedBy("Historic Environment Scotland"),
  nts: operatedBy("National Trust for Scotland"),
  rspb: operatedBy("Royal Society for the Protection of Birds"),
  woodland: operatedBy("Woodland Trust"),
  museum: select("?m wdt:P31/wdt:P279* wd:Q33506; wdt:P17 wd:Q145."),
};

async function wikidata(query: string): Promise<Row[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(WIKIDATA, {
      method: "POST",
      headers: { "user-agent": UA, accept: "application/sparql-results+json" },
      body: new URLSearchParams({ query }),
    }).catch(() => null);
    if (res?.ok) {
      const json = (await res.json()) as {
        results: { bindings: { m: { value: string }; mLabel: { value: string }; c: { value: string }; site?: { value: string } }[] };
      };
      return json.results.bindings.flatMap((b) => {
        const point = b.c.value.match(/Point\((-?[\d.]+) (-?[\d.]+)\)/);
        const name = b.mLabel.value;
        if (!point || /^Q\d+$/.test(name)) return [];
        const row: Row = [b.m.value.split("/").pop() ?? "", name, r5(Number(point[2])), r5(Number(point[1]))];
        if (b.site) row.push(b.site.value);
        return [row];
      });
    }
    await new Promise((r) => setTimeout(r, 15000));
  }
  throw new Error("wikidata failed");
}

// ---- Overpass (be gentle: public servers ask automated use to be small and rare) ----
const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const OSM = {
  nt: 'nwr(area.uk)["name"]["website"~"nationaltrust\\\\.org\\\\.uk/visit/"];',
  eh: 'nwr(area.uk)["operator"~"^English Heritage"]["name"];',
  cadw: 'nwr(area.uk)["operator"~"^Cadw"]["name"];',
  hes: 'nwr(area.uk)["operator"~"^Historic (Environment )?Scotland"]["name"];',
  nts: 'nwr(area.uk)["operator"~"^National Trust for Scotland"]["name"];',
  rspb: 'nwr(area.uk)["operator"~"^(RSPB|Royal Society for the Protection of Birds)"]["name"]["leisure"="nature_reserve"];',
  wt: 'nwr(area.uk)["operator"~"Wildlife Trust"]["name"]["leisure"="nature_reserve"];',
  woodland: 'nwr(area.uk)["operator"~"^Woodland Trust"]["name"];',
  town: 'node(area.uk)["name"]["place"~"^(city|town)$"]["population"];',
};

interface El {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags: Record<string, string>;
}

async function overpass(body: string): Promise<El[]> {
  const data = `[out:json][timeout:300];area["ISO3166-1"="GB"]->.uk;(${body});out center tags;`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(MIRRORS[attempt % MIRRORS.length], {
      method: "POST",
      headers: { "user-agent": UA },
      body: new URLSearchParams({ data }),
    }).catch(() => null);
    if (res?.ok) {
      const json = (await res.json()) as { elements: El[]; remark?: string };
      if (!json.remark && json.elements.length) return json.elements;
      console.warn("overpass:", json.remark ?? "no elements");
    }
    await new Promise((r) => setTimeout(r, 8000));
  }
  throw new Error("overpass: all mirrors failed");
}

async function osm(pack: keyof typeof OSM): Promise<Row[]> {
  let els = await overpass(OSM[pack]);
  if (pack === "town") {
    els = els
      .filter((e) => Number(e.tags.population) >= 60000 || e.tags.place === "city")
      .sort((a, b) => Number(b.tags.population) - Number(a.tags.population));
  }
  return els.flatMap((e) => {
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (lat == null || lon == null) return [];
    const row: Row = [`${e.type[0]}${e.id}`, e.tags.name, r5(lat), r5(lon)];
    const url = e.tags.website ?? e.tags["contact:website"];
    if (url && pack !== "town") row.push(url);
    return [row];
  });
}

// ---- merge ----
// facilities listed beside the real site (cafes, car parks...) are not places to tick
const NOISE = /caf[eé]|car park|parking|visitor centre|visitor center|shop|tea.?room|restaurant|toilet|campsite|holiday|cottage|bus park|exhibition|reception|ticket|bothy|kiosk/i;
const km = (a: Row, b: Row) => Math.hypot(((a[2] as number) - (b[2] as number)) * 111, ((a[3] as number) - (b[3] as number)) * 69);
const norm = (n: string) => n.toLowerCase().replace(/^the /, "").replace(/[^a-z0-9]/g, "");

function merge(...lists: Row[][]): Row[] {
  const out: Row[] = [];
  for (const row of lists.flat()) {
    if (NOISE.test(row[1] as string)) continue;
    // same name within 5km = same place; earlier list (richer data) wins
    if (out.some((o) => norm(o[1] as string) === norm(row[1] as string) && km(o, row) < 5)) continue;
    out.push(row);
  }
  return out;
}

const RHS: Row[] = [
  ["wisley", "RHS Garden Wisley", 51.3197, -0.4742, "https://www.rhs.org.uk/gardens/wisley"],
  ["hyde-hall", "RHS Garden Hyde Hall", 51.6372, 0.5894, "https://www.rhs.org.uk/gardens/hyde-hall"],
  ["rosemoor", "RHS Garden Rosemoor", 50.9264, -4.1962, "https://www.rhs.org.uk/gardens/rosemoor"],
  ["harlow-carr", "RHS Garden Harlow Carr", 53.9803, -1.539, "https://www.rhs.org.uk/gardens/harlow-carr"],
  ["bridgewater", "RHS Garden Bridgewater", 53.5171, -2.394, "https://www.rhs.org.uk/gardens/bridgewater"],
];

const write = (pack: string, rows: Row[]) => {
  writeFileSync(new URL(`../src/data/${pack}.json`, import.meta.url), JSON.stringify(rows));
  console.log(pack, rows.length);
};

if (wanted("rhs")) write("rhs", RHS);
if (wanted("museum")) write("museum", merge(await wikidata(WD.museum)));
for (const pack of ["nt", "eh", "cadw", "hes", "nts", "rspb", "woodland"] as const) {
  if (wanted(pack)) write(pack, merge(await osm(pack), await wikidata(WD[pack])));
}
if (wanted("wt")) write("wt", merge(await osm("wt")));
if (wanted("town")) write("town", await osm("town"));
