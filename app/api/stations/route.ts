import { NextRequest, NextResponse } from "next/server";
import { dialOf } from "../../bands";

const MIRRORS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://fr1.api.radio-browser.info",
];

type RadioBrowserStation = {
  stationuuid?: string;
  name?: string;
  country?: string;
  countrycode?: string;
  language?: string;
  tags?: string;
  codec?: string;
  bitrate?: number;
  url?: string;
  url_resolved?: string;
  hls?: number;
  lastcheckok?: number;
  votes?: number;
  clickcount?: number;
  geo_lat?: number | null;
  geo_long?: number | null;
};

const regionCountries: Record<string, string[]> = {
  Gulf: ["AE", "SA", "QA", "KW", "BH", "OM"],
  Europe: ["GB", "FR", "DE", "ES", "IT", "NL", "SE", "PL"],
  Americas: ["US", "CA", "BR", "MX", "AR", "CO"],
  Asia: ["JP", "KR", "IN", "SG", "TH", "ID", "PH", "TW"],
  Africa: ["ZA", "NG", "KE", "MA", "EG", "GH", "TN"],
};

const PLAYABLE_CODEC = /^(MP3|AAC|AAC\+|OGG|OPUS)$/i;

function isMusic(tags: string) {
  return /music|pop|rock|jazz|soul|dance|electronic|classical|metal|hip hop|r&b|rnb|rap|reggae|country|disco|house|techno|trance|lofi|ambient|indie|folk|latin|arabic|khaliji|bollywood|chill|funk|blues|world|afrobeat|hits|oldies|80s|90s|soundtrack|acoustic|alternative|bossa|salsa/i.test(tags);
}

function streamFor(station: RadioBrowserStation) {
  return station.url_resolved || station.url || "";
}

async function requestStations(path: string) {
  for (const mirror of MIRRORS) {
    try {
      const response = await fetch(`${mirror}${path}`, {
        headers: { "User-Agent": "Frequencies-CoreS3/0.1 (+world radio tuner)" },
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (response.ok) return (await response.json()) as RadioBrowserStation[];
    } catch {
      // Try the next public Radio Browser mirror.
    }
  }
  return [];
}

function dedupe(stations: RadioBrowserStation[]) {
  const seen = new Set<string>();
  return stations.filter((station) => {
    const key = station.stationuuid || `${station.name}|${streamFor(station)}`;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const playable = (station: RadioBrowserStation) => station.lastcheckok !== 0 && streamFor(station).startsWith("https://") && station.hls !== 1 && PLAYABLE_CODEC.test(station.codec || "");

/** Stations that say their real frequency in their name, for the FM and AM dial. */
async function dialStations() {
  const search = "/json/stations/search?hidebroken=true&is_https=true&order=clickcount&reverse=true";
  const batches = await Promise.all([requestStations(`${search}&countrycode=AE&limit=200`), requestStations(`${search}&name=FM&limit=900`), requestStations(`${search}&name=AM&limit=400`), requestStations(`${search}&limit=600`)]);
  const taken = new Map<number, number>();
  const stations = dedupe(batches.flat()).filter(playable).flatMap((station) => {
    const at = dialOf(station.name || ""); if (!at) return [];
    // Three at one spot is enough: the popular ones come first.
    const here = taken.get(at.freq) ?? 0; if (here >= 3) return []; taken.set(at.freq, here + 1);
    return [{ id: station.stationuuid || station.name, name: station.name, country: station.country, code: station.countrycode || "WW", genre: (station.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 3).join(" · ") || "Radio", streamUrl: streamFor(station), codec: (station.codec || "unknown").toUpperCase(), bitrate: Number(station.bitrate || 0), lat: station.geo_lat ?? null, lon: station.geo_long ?? null, ...at }];
  });
  return NextResponse.json({ source: "Radio Browser", stations }, { headers: stations.length ? { "Cache-Control": "public, max-age=1800" } : {} });
}

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.has("dial")) return dialStations();
  const category = request.nextUrl.searchParams.get("category") === "everything" ? "everything" : "music";
  const region = request.nextUrl.searchParams.get("region") || "All";
  const countries = regionCountries[region] || [];

  // Radio Browser's `countrycode` parameter matches a single ISO code at a time,
  // so regional lookups fan out per country in parallel.
  const queries: Array<Promise<RadioBrowserStation[]>> = countries.length
    ? [
        ...countries.map((code) =>
          requestStations(`/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=45&countrycode=${code}`)
        ),
        ...(region === "Gulf"
          ? [requestStations("/json/stations/search?name=Dubai&hidebroken=true&is_https=true&order=votes&reverse=true&limit=35")]
          : []),
      ]
    : [
        requestStations("/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=260"),
        requestStations("/json/stations/search?hidebroken=true&is_https=true&order=clickcount&reverse=true&limit=180"),
        requestStations("/json/stations/search?name=Dubai&hidebroken=true&is_https=true&order=votes&reverse=true&limit=35"),
        requestStations("/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=25&countrycode=AE"),
        requestStations("/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=20&countrycode=JP"),
        requestStations("/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=20&countrycode=ZA"),
      ];

  const batches = await Promise.all(queries);
  const raw = region === "All"
    ? [...batches[2], ...batches[3], ...batches[0], ...batches[1], ...batches[4], ...batches[5]]
    : batches.flat();

  const stations = dedupe(raw)
    .filter((station) => {
      const stream = streamFor(station);
      const tags = `${station.tags || ""} ${station.language || ""}`;
      return (
        station.lastcheckok !== 0 &&
        stream.startsWith("https://") &&
        station.hls !== 1 &&
        PLAYABLE_CODEC.test(station.codec || "") &&
        (category === "music" ? isMusic(tags) : !isMusic(tags))
      );
    })
    .slice(0, 200)
    .map((station, index) => {
      const tags = (station.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean);
      const isUae = station.countrycode === "AE" || /dubai|abu dhabi|uae|emirates/i.test(`${station.name} ${station.country}`);
      return {
        id: station.stationuuid || `${station.name}-${index}`,
        name: station.name || "Unnamed station",
        country: station.country || station.countrycode || "Worldwide",
        code: station.countrycode || "WW",
        region: isUae ? "Gulf" : region === "All" ? "Worldwide" : region,
        genre: tags.slice(0, 3).join(" · ") || (category === "music" ? "Music" : "Talk · news · culture"),
        streamUrl: streamFor(station),
        codec: (station.codec || "unknown").toUpperCase(),
        bitrate: Number(station.bitrate || 0),
        lat: station.geo_lat ?? null,
        lon: station.geo_long ?? null,
        listeners: Number(station.clickcount || station.votes || 0),
        uae: isUae,
      };
    })
    .sort((a, b) => Number(b.uae) - Number(a.uae));

  return NextResponse.json({ source: "Radio Browser", category, stations });
}
