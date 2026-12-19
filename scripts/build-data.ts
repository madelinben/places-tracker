// Snapshots UK place packs into src/data/<pack>.json as [id, name, lat, lng, website?, detail?, image?] rows.
// nt, eh: Wikidata (CC0) + OpenStreetMap (Overpass, ODbL). museum: Wikidata. town: OSM.
// rhs, mystery: curated.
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

// Mystery Guides (mysteryguides.co.uk): one book per walk; the pin is the start point printed on
// each product page. Coordinates are hand-placed at that landmark (approximate).
// The 7th column is the front cover's path on the shop's image host. Covers are linked, never copied.
const COVERS: Record<string, string> = {
  bath: "files/Bath_TreasureHunt_FrontCoverfinal.png?v=1777974153",
  birmingham: "files/Birmingham_TreasureHunt_FrontCover-Copy.png?v=1697815151",
  brighton: "files/BrightoncoverFINAL_9f5cae31-1e94-4c89-8ef2-395c7309b694.png?v=1777974207",
  bristol: "files/Bristol_FrontCover-March2026-Copy_b89b39a2-e97b-4fe8-98f6-6e4efe5c4206.png?v=1777974182",
  cambridge: "files/Cambridge_TreasureHunt_FrontCover-Copy_2.png?v=1697815237",
  canterbury: "files/Canterbury_TreasureHunt_FrontCover-Copy.png?v=1729598591",
  cardiff: "files/Cardiff_TreasureHunt_FrontCover-Copy.png?v=1688550647",
  chester: "files/Chester_CROPPED.png?v=1689693053",
  edinburgh: "products/Edinburgh_TreasureHunt_FrontCover_f39a15a9-e92e-4c11-80c1-5f4bbd1bbe3b.png?v=1666704683",
  exeter: "files/9781738422050-min.png?v=1723018735",
  glasgow: "files/Glasgow_TreasureHunt_FrontCover-purple-Copy.png?v=1715855016",
  hull: "files/sharedimage_1.png?v=1760599832",
  leeds: "files/Leeds_TreasureHunt_FrontCover-Copy_2.png?v=1697815102",
  leicester: "files/Leicester_TreasureHunt_FrontCover-Copy-min.png?v=1722854889",
  lincoln: "files/LincolnFinalcropped.png?v=1756310977",
  liverpool: "files/Liverpool_TreasureHunt_FrontCover-Copy_2.png?v=1697815278",
  londoncity: "files/London_TreasureHunt_FrontCover-Copy.png?v=1699023685",
  londontower: "files/9781068515125.png?v=1745912012",
  londonfleetstreet: "files/CityOfLondon_TreasureHunt_FrontCover.png?v=1764672098",
  londonwestend: "files/LondonWestEndcompressed.png?v=1790076630",
  manchester: "files/Manchester-min_4ff7efcb-7c99-407a-98cf-71eb400ae68a.png?v=1777974025",
  newcastle: "files/Newcastle_TreasureHunt_FrontCover.png?v=1777973979",
  norwich: "files/Norwich_TreasureHunt_FrontCover.png?v=1709754039",
  nottingham: "files/Nottingham_TreasureHunt_FrontCover-Copy_2.png?v=1697815354",
  oxford: "files/Oxford_TreasureHunt_FrontCover-HolyGrail_edc0288a-6018-4978-b0a8-f42a84d42c96.png?v=1777974117",
  plymouth: "files/9781738422067-min.png?v=1719934555",
  portsmouth: "files/Portsmouth_TreasureHunt_FrontCover_nobg.png?v=1762956342",
  reading: "files/Reading_TreasureHunt_FrontCover-Copy.png?v=1790928014",
  sheffield: "files/Sheffield_TreasureHunt_FrontCover-Copy.png?v=1697190453",
  shrewsbury: "files/Shrewsbury.webp?v=1782799758",
  southampton: "files/Southampton_TreasureHunt_FrontCover-Copy_2.png?v=1697815397",
  stratford: "files/Stratford_TreasureHunt_FrontCover-Copy.png?v=1697815429",
  winchester: "products/Winchester_TreasureHunt_FrontCover_nobgcrop.png?v=1666337576",
  windsor: "files/9781068515101-min_1.png?v=1726750315",
  york: "files/York_front_website-Copy.png?v=1792152958",
};
const mg = (slug: string, city: string, title: string, lat: number, lng: number, start: string): Row => [
  slug, `${city}: ${title}`, lat, lng, `https://www.mysteryguides.co.uk/products/${slug}`, `Starts at ${start}`, COVERS[slug],
];
const MYSTERY: Row[] = [
  mg("bath", "Bath", "The Prince's Stolen Statue", 51.3815, -2.359, "Bath Abbey"),
  mg("birmingham", "Birmingham", "The Fake Cheque Fiasco", 52.4797, -1.9028, "Victoria Square"),
  mg("brighton", "Brighton", "Brighton Rock", 50.8277, -0.1395, "The Lord Nelson Inn, Trafalgar Street"),
  mg("bristol", "Bristol", "The Sabotaged Balloon", 51.4547, -2.5933, "Corn Street"),
  mg("cambridge", "Cambridge", "The Professor's Impossible Puzzle", 52.2054, 0.1182, "Great St Mary's Church"),
  mg("canterbury", "Canterbury", "The Secret Page", 51.2789, 1.0811, "Christchurch Gate"),
  mg("cardiff", "Cardiff", "Cardiff's Missing Masterpiece", 51.4831, -3.1748, "Friary Gardens"),
  mg("chester", "Chester", "The Missing 9th Legion", 53.189, -2.8862, "Roman Amphitheatre"),
  mg("edinburgh", "Edinburgh", "The Midnight Body Snatcher", 55.9497, -3.1905, "High Street, Old Town"),
  mg("exeter", "Exeter", "Drake's Last Orders", 50.7253, -3.5308, "Royal Albert Memorial Museum"),
  mg("glasgow", "Glasgow", "The Whisky Bottle Bandit", 55.8596, -4.2581, "Glasgow Central Station"),
  mg("hull", "Hull", "The Golden Telescope", 53.7425, -0.3305, "The Lion and Key pub"),
  mg("leeds", "Leeds", "Houdini's Golden Handcuffs", 53.8, -1.5485, "Leeds Art Gallery"),
  mg("leicester", "Leicester", "King Richard's Secret Note", 52.6311, -1.1365, "Magazine Square"),
  mg("lincoln", "Lincoln", "King John's Lost Crown", 53.2305, -0.5408, "St Martin's Churchyard"),
  mg("liverpool", "Liverpool", "The Stolen Golden Record", 53.4005, -2.9922, "Royal Albert Dock"),
  mg("londoncity", "London", "The Great Coin Robbery", 51.5133, -0.0855, "Cornhill, City of London"),
  mg("londontower", "London", "The Crown Jewels", 51.5096, -0.0775, "Tower Hill Scaffold Site"),
  mg("londonfleetstreet", "London", "The Holy Grail", 51.5131, -0.1101, "Temple Church"),
  mg("londonwestend", "London", "Who Pushed Molly May?", 51.5104, -0.1203, "The Savoy"),
  mg("manchester", "Manchester", "The Strangeways Soprano", 53.4779, -2.2445, "Manchester Central Library"),
  mg("newcastle", "Newcastle", "The Match-Ball Burglar", 54.9747, -1.6148, "Eldon Square"),
  mg("norwich", "Norwich", "The Stolen Canary", 52.6319, 1.301, "Norwich Cathedral"),
  mg("nottingham", "Nottingham", "Robin Hood's Secret Stash", 52.9506, -1.1515, "Robin Hood Statue"),
  mg("oxford", "Oxford", "The Golden Bat", 51.7522, -1.2569, "The Chequers pub"),
  mg("plymouth", "Plymouth", "The Golden Scallop", 50.3666, -4.1325, "Golden Scallop, Commercial Road"),
  mg("portsmouth", "Portsmouth", "Nelson's Stolen Diamonds", 50.7905, -1.106, "Statue of Nelson, Old Portsmouth"),
  mg("reading", "Reading", "The Ringmaster's Whip", 51.4588, -0.9719, "Reading station"),
  mg("sheffield", "Sheffield", "The Golden Flamingo Club", 53.3804, -1.472, "Sheffield War Memorial"),
  mg("shrewsbury", "Shrewsbury", "Darwin's Secret Sketch", 52.7096, -2.751, "Shrewsbury Library"),
  mg("southampton", "Southampton", "Titanic's Missing Millions", 50.9113, -1.4048, "Titanic Musicians Memorial"),
  mg("stratford", "Stratford-upon-Avon", "Shakespeare's Lucky Quill", 52.1934, -1.711, "Shakespeare Memorial Fountain"),
  mg("winchester", "Winchester", "The Golden Tankard", 51.0627, -1.3199, "Winchester Plague Memorial"),
  mg("windsor", "Windsor & Eton", "The Lucky Horseshoe", 51.4877, -0.6094, "Eton High Street"),
  mg("york", "York", "The Gunpowder Snitch", 53.962, -1.0819, "York Minster"),
];

const write = (pack: string, rows: Row[]) => {
  writeFileSync(new URL(`../src/data/${pack}.json`, import.meta.url), JSON.stringify(rows));
  console.log(pack, rows.length);
};

if (wanted("rhs")) write("rhs", RHS);
if (wanted("mystery")) write("mystery", MYSTERY);
if (wanted("museum")) write("museum", merge(await wikidata(WD.museum)));
for (const pack of ["nt", "eh"] as const) {
  if (wanted(pack)) write(pack, merge(await osm(pack), await wikidata(WD[pack])));
}
if (wanted("town")) write("town", await osm("town"));
