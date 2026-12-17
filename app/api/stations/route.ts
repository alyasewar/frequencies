import { NextRequest, NextResponse } from "next/server";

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
  Gulf: ["AE", "QA", "BH", "KW", "OM", "SA"],
  Europe: ["GB", "FR", "DE", "ES", "IT", "PT", "NL", "SE", "NO"],
  Americas: ["US", "CA", "MX", "AR", "BR", "CL"],
  Asia: ["JP", "KR", "IN", "SG", "TH", "ID"],
  Africa: ["ZA", "NG", "KE", "GH", "MA", "EG"],
};

function isMusic(tags: string) {
  return /music|pop|rock|jazz|soul|dance|electronic|classical|metal|hip hop|r&b|reggae|country|disco|house|techno|trance|lofi|ambient/i.test(tags);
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

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category") === "everything" ? "everything" : "music";
  const region = request.nextUrl.searchParams.get("region") || "All";
  const countries = regionCountries[region] || [];
  const countryParam = countries.length ? `&countrycode=${countries.slice(0, 6).join(",")}` : "";
  const base = `/json/stations/search?hidebroken=true&is_https=true&order=votes&reverse=true&limit=80&codec=MP3${countryParam}`;

  // The Dubai search is intentional: Radio Browser contains UAE stations, but
  // the broad AE list also includes international branded streams registered in AE.
  const [general, dubai] = await Promise.all([
    requestStations(base),
    region === "All" || region === "Gulf"
      ? requestStations("/json/stations/search?name=Dubai&hidebroken=true&order=votes&reverse=true&limit=30")
      : Promise.resolve([]),
  ]);

  const stations = dedupe([...dubai, ...general])
    .filter((station) => {
      const stream = streamFor(station);
      const tags = `${station.tags || ""} ${station.language || ""}`;
      return station.lastcheckok !== 0 && stream && station.hls !== 1 && (category === "music" ? isMusic(tags) : !isMusic(tags));
    })
    .slice(0, 60)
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
