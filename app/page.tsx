"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BANDS, dialOf, digits, shortName, type Band } from "./bands";
import { Dial } from "./dial";
import { Globe } from "./globe";
import { placeOf } from "./places";
import { hiss } from "./static";

type Region = "Gulf" | "Europe" | "Americas" | "Asia" | "Africa";
type Category = "music" | "everything";
type Station = {
  id: string;
  name: string;
  city: string;
  country: string;
  code: string;
  region: Region | "Worldwide";
  genre: string;
  color: string;
  timezone: string;
  listeners: string;
  streamUrl: string;
  codec: string;
  bitrate: number;
  lat: number | null;
  lon: number | null;
};

// Bright enough to carry near-black text as a whole page.
const COLORS = ["#ff8a5b", "#ffc83d", "#8fd35f", "#63c9f5", "#ffa0c8", "#bba6ff", "#4ed8b4"];
const colorOf = (code: string) => COLORS[[...code].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % COLORS.length];
const REGION_CODES: Record<Region, string> = { Gulf: "AE QA BH KW OM SA", Europe: "GB IE FR DE ES IT PT NL BE SE NO FI DK CH AT PL CZ SK HU RO BG GR HR RS SI UA EE LV LT", Americas: "US CA MX AR BR CL CO PE VE UY EC CU DO JM", Asia: "JP KR CN TW HK IN PK LK BD SG MY TH ID PH VN KZ", Africa: "ZA NG KE GH MA EG TN DZ ET UG TZ SN" };

const FALLBACK_STATIONS: Station[] = [
  { id: "mirchi-dubai", name: "Radio Mirchi Dubai", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", genre: "Hindi · Bollywood · music", color: "", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://eu8.fastcast4u.com/proxy/clyedupq/?mp=/1", codec: "MP3", bitrate: 128, lat: 25.2, lon: 55.3 },
  { id: "dj-dubai", name: "DJ Radio Dubai", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", genre: "Dance · electronic · music", color: "", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://listen.radioking.com/radio/623812/stream/685903", codec: "MP3", bitrate: 128, lat: 25.2, lon: 55.3 },
  { id: "dubai-eye", name: "Dubai Eye 103.8", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", genre: "Talk · culture · stories", color: "", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://gbradio.cdn.tibus.net/U105?aw_0_1st.playerId=wireless-website&_=477645", codec: "AAC", bitrate: 96, lat: 25.2, lon: 55.3 },
  { id: "nts-radio", name: "NTS Radio", city: "London", country: "United Kingdom", code: "GB", region: "Europe", genre: "Eclectic · underground · music", color: "", timezone: "Europe/London", listeners: "LIVE", streamUrl: "https://stream-relay-geo.ntslive.co.uk/stream", codec: "MP3", bitrate: 128, lat: 51.5, lon: -0.1 },
  { id: "fip", name: "FIP", city: "Paris", country: "France", code: "FR", region: "Europe", genre: "Jazz · soul · discovery", color: "", timezone: "Europe/Paris", listeners: "LIVE", streamUrl: "https://icecast.radiofrance.fr/fip-hifi.aac", codec: "AAC", bitrate: 192, lat: 48.9, lon: 2.3 },
  { id: "wnyc", name: "WNYC", city: "New York", country: "United States", code: "US", region: "Americas", genre: "Public radio · ideas", color: "", timezone: "America/New_York", listeners: "LIVE", streamUrl: "https://fm939.wnyc.org/wnycfm", codec: "MP3", bitrate: 128, lat: 40.7, lon: -74.0 },
].map((station) => ({ ...station, color: colorOf(station.code) }) as Station);

const REGIONS: Array<"All" | Region> = ["All", "Gulf", "Europe", "Americas", "Asia", "Africa"];

// One zone per country; countries spread over several are left out rather than guessed.
const ZONES: Record<string, string> = { AE: "Asia/Dubai", QA: "Asia/Qatar", BH: "Asia/Bahrain", KW: "Asia/Kuwait", OM: "Asia/Muscat", SA: "Asia/Riyadh", GB: "Europe/London", IE: "Europe/Dublin", FR: "Europe/Paris", DE: "Europe/Berlin", ES: "Europe/Madrid", IT: "Europe/Rome", PT: "Europe/Lisbon", NL: "Europe/Amsterdam", BE: "Europe/Brussels", SE: "Europe/Stockholm", NO: "Europe/Oslo", FI: "Europe/Helsinki", DK: "Europe/Copenhagen", CH: "Europe/Zurich", AT: "Europe/Vienna", PL: "Europe/Warsaw", CZ: "Europe/Prague", SK: "Europe/Bratislava", HU: "Europe/Budapest", RO: "Europe/Bucharest", BG: "Europe/Sofia", GR: "Europe/Athens", HR: "Europe/Zagreb", RS: "Europe/Belgrade", SI: "Europe/Ljubljana", UA: "Europe/Kyiv", TR: "Europe/Istanbul", JP: "Asia/Tokyo", KR: "Asia/Seoul", CN: "Asia/Shanghai", IN: "Asia/Kolkata", SG: "Asia/Singapore", TH: "Asia/Bangkok", PH: "Asia/Manila", ZA: "Africa/Johannesburg", NG: "Africa/Lagos", KE: "Africa/Nairobi", GH: "Africa/Accra", MA: "Africa/Casablanca", EG: "Africa/Cairo", AR: "America/Argentina/Buenos_Aires", PE: "America/Lima", CO: "America/Bogota" };
function getLocalTime(timezone: string) { if (!timezone) return ""; try { return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(new Date()); } catch { return ""; } }
const COUNTRY_NAMES = new Intl.DisplayNames(["en"], { type: "region" });
function countryName(code: string, given?: string) { try { if (code !== "WW") return COUNTRY_NAMES.of(code) ?? given ?? "Online"; } catch { /* not a real country code */ } return given && given !== "Worldwide" ? given : "Online"; }
function slug(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function regionFor(code: string): Station["region"] { return (Object.keys(REGION_CODES) as Region[]).find((key) => REGION_CODES[key].includes(code)) ?? "Worldwide"; }
function normalizeStation(value: { id?: string; name?: string; code?: string; country?: string; region?: string; genre?: string; streamUrl?: string; codec?: string; bitrate?: number; lat?: number | null; lon?: number | null; listeners?: number | string }, index: number): Station {
  // Directory names often carry the bitrate or format; that has its own column.
  const full = String(value.name || "").replace(/\s*[([][^)\]]*\b(\d+\s*k|kbps|mp3|aac|hd)\b[^)\]]*[)\]]/gi, "").replace(/\s+\d+\s*k(bps)?\b.*$/i, "").trim();
  // Some names list every alias. Past a line's length, the first one is enough.
  const name = (full.length > 44 && full.split(/\s[-–|]\s|\s*[(:]/)[0].trim()) || full || "Unnamed station";
  const code = String(value.code || "WW");
  return { id: String(value.id || `${slug(name)}-${index}`), name, city: "", country: countryName(code, value.country), code, region: value.region && value.region !== "Worldwide" ? value.region as Station["region"] : regionFor(code), genre: String(value.genre || "Radio"), color: colorOf(code), timezone: ZONES[code] ?? "", listeners: value.listeners ? String(value.listeners) : "LIVE", streamUrl: String(value.streamUrl || ""), codec: String(value.codec || "UNKNOWN").toUpperCase(), bitrate: Number(value.bitrate || 0), lat: typeof value.lat === "number" ? value.lat : null, lon: typeof value.lon === "number" ? value.lon : null };
}

/** The place, then the country, without saying either twice. */
const whereOf = (station: Station) => [station.city, station.country].filter(Boolean).join(", ");

export default function Home() {
  const [category, setCategory] = useState<Category>("music");
  const [stations, setStations] = useState<Station[]>(FALLBACK_STATIONS);
  const [selectedId, setSelectedId] = useState("mirchi-dubai");
  const [region, setRegion] = useState<"All" | Region>("All");
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(72);
  const [favorites, setFavorites] = useState<string[]>(["mirchi-dubai", "nts-radio"]);
  const [nightMode, setNightMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ticketRef = useRef(0);
  const [connecting, setConnecting] = useState(false);
  const [mode, setMode] = useState<"globe" | "dial">("globe");
  const [band, setBand] = useState<Band>("FM");
  const [onAir, setOnAir] = useState<DialStation[]>(() => toDial(FALLBACK_STATIONS));
  const [dialId, setDialId] = useState("dubai-eye");
  const [between, setBetween] = useState<{ freq: number; id: string | null } | null>(null);

  const inBand = useMemo(() => onAir.filter((station) => station.band === band).sort((a, b) => a.freq - b.freq || (a.id < b.id ? -1 : 1)), [onAir, band]);
  const dialled = inBand.find((station) => station.id === dialId) ?? inBand[0];
  const selected = (mode === "dial" ? dialled : stations.find((station) => station.id === selectedId)) ?? stations[0] ?? FALLBACK_STATIONS[0];
  const filteredStations = useMemo(() => stations.filter((station) => {
    const matchesRegion = region === "All" || station.region === region;
    const haystack = `${station.name} ${station.city} ${station.country} ${station.genre}`.toLowerCase();
    return matchesRegion && haystack.includes(query.toLowerCase());
  }), [query, region, stations]);

  const showToast = useCallback((message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2400); }, []);

  const stopAudio = useCallback(() => {
    ticketRef.current += 1;
    setConnecting(false);
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    setPlaying(false);
  }, []);

  const playStation = useCallback(async (station: Station, others?: Station[]) => {
    if (!station.streamUrl) { showToast("This station has no stream to play"); return; }
    if (!audioRef.current) {
      const nextAudio = new Audio();
      nextAudio.preload = "none";
      audioRef.current = nextAudio;
    }
    const audio = audioRef.current;
    const ticket = ++ticketRef.current; // a newer choice cancels this one
    audio.volume = muted ? 0 : volume / 100;
    setConnecting(true);
    const candidates = others ? [station, ...others] : [station, ...stations.filter((candidate) => candidate.id !== station.id && candidate.streamUrl)].slice(0, 4);
    for (const candidate of candidates) {
      audio.src = candidate.streamUrl;
      try {
        await Promise.race([audio.play(), new Promise((_, reject) => window.setTimeout(() => reject(new Error("slow")), 9000))]);
        if (ticket !== ticketRef.current) return;
        (others ? setDialId : setSelectedId)(candidate.id);
        setPlaying(true);
        setConnecting(false);
        if (candidate.id !== station.id) showToast(`${station.name} isn't answering. Playing ${candidate.name} instead.`);
        return;
      } catch {
        if (ticket !== ticketRef.current) return;
        audio.pause();
      }
    }
    setPlaying(false);
    setConnecting(false);
    showToast(others ? "Only static here. Press Seek for the next station." : "No station answered. Try another one.");
  }, [muted, showToast, stations, volume]);

  useEffect(() => () => { audioRef.current?.pause(); hiss(0); }, []);
  useEffect(() => {
    if (mode !== "dial") return;
    let cancelled = false;
    fetch("/api/stations?dial=1").then((response) => response.ok ? response.json() : Promise.reject(new Error("directory unavailable"))).then((payload) => {
      const next = Array.isArray(payload.stations) ? toDial(payload.stations.map(normalizeStation)) : [];
      if (!cancelled && next.length) { setOnAir(next); setDialId((id) => next.some((station) => station.id === id) ? id : (next.find((station) => /dubai eye/i.test(station.name)) ?? next[0]).id); }
    }).catch(() => { if (!cancelled) showToast("Can't reach the directory, so only saved stations are on the dial."); });
    return () => { cancelled = true; };
  }, [mode, showToast]);
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = muted ? 0 : volume / 100;
  }, [muted, volume]);
  useEffect(() => {
    let cancelled = false;
    const startLoading = window.setTimeout(() => { if (!cancelled) setLoading(true); }, 0);
    fetch(`/api/stations?category=${category}&region=${region}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("directory unavailable")))
      .then((payload) => {
        if (cancelled) return;
        const next = Array.isArray(payload.stations) ? payload.stations.map(normalizeStation) : [];
        if (next.length) { setStations(next); setSelectedId(next[0].id); }
        else { setStations(FALLBACK_STATIONS); showToast("The directory is empty right now, so these are six saved stations."); }
      })
      .catch(() => { if (!cancelled) { setStations(FALLBACK_STATIONS); showToast("Can't reach the directory, so these are six saved stations."); } })
      .finally(() => { window.clearTimeout(startLoading); if (!cancelled) setLoading(false); });
    return () => { cancelled = true; window.clearTimeout(startLoading); };
  }, [category, region, showToast]);

  const tuneTo = useCallback((station: Station) => {
    setSelectedId(station.id);
    void playStation(station);
  }, [playStation]);

  // Around the world, west to east: the order the globe turns through them.
  const spots = useMemo(() => {
    const list = filteredStations.length ? filteredStations : stations;
    return list.flatMap((station, index) => { const at = placeOf(station.code, station.lat, station.lon, index); return at ? [{ id: station.id, name: station.name, lat: at[0], lon: at[1] }] : []; }).sort((a, b) => a.lon - b.lon);
  }, [filteredStations, stations]);
  const tuneToId = useCallback((id: string) => {
    const station = stations.find((item) => item.id === id);
    if (station) tuneTo(station);
  }, [stations, tuneTo]);
  const selectByOffset = useCallback((offset: number) => {
    if (!spots.length) return;
    const index = Math.max(0, spots.findIndex((spot) => spot.id === selectedId));
    tuneToId(spots[(index + offset + spots.length) % spots.length].id);
  }, [spots, selectedId, tuneToId]);
  const scan = () => { const others = filteredStations.filter((station) => station.id !== selectedId); tuneTo(others[Math.floor(Math.random() * others.length)] ?? selected); };

  const tuneDial = useCallback((id: string) => { const station = onAir.find((item) => item.id === id); if (!station) return; setDialId(id); void playStation(station, []); }, [onAir, playStation]);
  /** Goes up or down the band until something answers, the way a car radio does. */
  const seek = useCallback((direction: 1 | -1) => {
    if (!inBand.length) return;
    const at = Math.max(0, inBand.findIndex((station) => station.id === dialled?.id)), row = Array.from({ length: Math.min(6, inBand.length) }, (_, i) => inBand[(((at + direction * (i + 1)) % inBand.length) + inBand.length) % inBand.length]);
    setDialId(row[0].id); void playStation(row[0], row.slice(1));
  }, [inBand, dialled, playStation]);
  const turning = useCallback((freq: number | null, id: string | null) => { setBetween(freq === null ? null : { freq, id }); const quiet = freq === null || muted; if (audioRef.current) audioRef.current.volume = muted ? 0 : (volume / 100) * (freq === null ? 1 : 0.15); hiss(quiet ? 0 : (volume / 100) * (id ? 0.02 : 0.09)); }, [muted, volume]);
  const switchMode = (next: "globe" | "dial") => { if (next === mode) return; stopAudio(); setMode(next); };
  const togglePlay = () => playing || connecting ? stopAudio() : void playStation(selected, mode === "dial" ? [] : undefined);
  const switchCategory = (next: Category) => { stopAudio(); setCategory(next); };
  const switchRegion = (next: "All" | Region) => { stopAudio(); setRegion(next); };
  const toggleFavorite = (stationId = selected.id) => setFavorites((value) => value.includes(stationId) ? value.filter((id) => id !== stationId) : [...value, stationId]);
  const tuned = playing || connecting;
  const time = useLocalTime(selected.timezone);

  return (
    <main className={mode === "dial" ? "set" : nightMode ? "night" : ""} style={{ "--signal": selected.color } as React.CSSProperties}>
      <div className="grain" aria-hidden="true" />
      <header className="top">
        <a className="name" href="#tuner">Frequencies</a>
        <div className="modes" role="group" aria-label="How to tune">
          <button aria-pressed={mode === "globe"} onClick={() => switchMode("globe")}>Globe</button>
          <button aria-pressed={mode === "dial"} onClick={() => switchMode("dial")}>Dial</button>
        </div>
        <p>{loading ? "Looking up stations" : mode === "dial" ? `${inBand.length} stations on ${band}` : `${stations.length} stations, live`}</p>
        {mode === "globe" && <button className="light" onClick={() => setNightMode(!nightMode)} aria-pressed={nightMode}>{nightMode ? "Day" : "Night"}</button>}
      </header>

      {mode === "dial" ? (
        <section className="receiver" id="tuner" aria-label="Radio dial">
          <Dial band={band} marks={inBand} selectedId={dialled?.id ?? ""} live={playing && !between} onHover={turning} onTune={tuneDial} onSeek={seek} />
          <div className="panel">
            <div className="status"><span className={playing ? "live on" : "live"}>LIVE<i /></span>{time && <time title={`The time in ${selected.country}`}>{time}</time>}</div>
            <Readout band={band} station={between ? inBand.find((station) => station.id === between.id) : dialled} freq={between?.freq ?? dialled?.freq ?? BANDS[band].from} connecting={connecting} />
            <div className="bands" role="group" aria-label="Band">{(["FM", "AM"] as const).map((item) => <button key={item} aria-pressed={band === item} onClick={() => { if (item !== band) { stopAudio(); setBand(item); } }}>{item}</button>)}</div>
            <div className="controls">
              <button className="play" onClick={togglePlay} aria-label={tuned ? "Stop radio" : "Play radio"}><svg viewBox="0 0 24 24" aria-hidden="true">{tuned ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.500z" /> : <path d="M8 4.500v15l12-7.500z" />}</svg></button>
              <button onClick={() => seek(-1)}>Seek down</button>
              <button onClick={() => seek(1)}>Seek up</button>
              <label className="level">Volume<input type="range" min="0" max="100" value={muted ? 0 : volume} style={{ "--fill": `${muted ? 0 : volume}%` } as React.CSSProperties} onChange={(event) => { setMuted(false); setVolume(Number(event.target.value)); }} /></label>
            </div>
          </div>
        </section>
      ) : <section className="stage" id="tuner" aria-label="Radio tuner">
        <div className="now">
          <h1
            key={tuned ? selected.id : "idle"}
            className={connecting ? "connecting" : ""}
            style={{
              "--fit": tuned
                ? Math.max(
                    0.42,
                    Math.min(
                      1,
                      9 / Math.max(1, ...selected.name.split(/\s+/).map((word) => word.length)),
                      28 / Math.max(1, selected.name.length),
                    ),
                  )
                : 1,
            } as React.CSSProperties}
          >
            {tuned ? selected.name : "Find a signal."}
          </h1>
          <p className="where">
            {connecting && "Connecting to "}
            {tuned ? whereOf(selected) : <>Tuned to <b>{selected.name}</b>, {whereOf(selected)}</>}
            {time && <>. It&apos;s <b>{time}</b> there.</>}
          </p>
          <div className="controls">
            <button className="play" onClick={togglePlay} aria-label={tuned ? "Stop radio" : "Play radio"}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{tuned ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.500z" /> : <path d="M8 4.500v15l12-7.500z" />}</svg>
            </button>
            <button onClick={() => selectByOffset(-1)}>West</button>
            <button onClick={() => selectByOffset(1)}>East</button>
            <button onClick={scan}>Surprise me</button>
          </div>
          <div className="volume">
            <button onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? "Muted" : "Volume"}</button>
            <input aria-label="Volume" type="range" min="0" max="100" value={muted ? 0 : volume} style={{ "--fill": `${muted ? 0 : volume}%` } as React.CSSProperties} onChange={(event) => { setMuted(false); setVolume(Number(event.target.value)); }} />
          </div>
        </div>
        <div className="tuner">
          <Globe spots={spots} selectedId={selectedId} playing={playing} theme={`${selected.color}${nightMode}`} onTune={tuneToId} onStep={selectByOffset} />
          <p>Drag to tune. The ring is the hour of the day, and the needle is where you are.</p>
        </div>
      </section>}

      {mode === "globe" && <section className="guide" id="stations">
        <div className="guide-head">
          <h2>Station guide</h2>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a place or a sound" aria-label="Find a place or a sound" />
        </div>
        <div className="filters">
          <div role="group" aria-label="What to listen to">
            <button aria-pressed={category === "music"} onClick={() => switchCategory("music")}>Music</button>
            <button aria-pressed={category === "everything"} onClick={() => switchCategory("everything")}>Talk and the rest</button>
          </div>
          <div role="group" aria-label="Region">{REGIONS.map((item) => <button key={item} aria-pressed={region === item} onClick={() => switchRegion(item)}>{item === "All" ? "Everywhere" : item}</button>)}</div>
        </div>
        <ul className="list">
          {filteredStations.map((station) => (
            <li key={station.id} className={selected.id === station.id ? "on" : ""} style={{ "--own": station.color } as React.CSSProperties}>
              <button className="row" onClick={() => tuneTo(station)} aria-current={selected.id === station.id || undefined}>
                <strong>{station.name}</strong>
                <span className="place">{whereOf(station)}</span>
                <span className="genre">{station.genre}</span>
                <span className="rate">{station.bitrate ? `${station.bitrate} kbps` : station.codec}</span>
              </button>
              <button className="save" onClick={() => toggleFavorite(station.id)} aria-pressed={favorites.includes(station.id)} aria-label={`Save ${station.name}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.500h12v17l-6-4.5-6 4.500z" /></svg>
              </button>
            </li>
          ))}
        </ul>
        {filteredStations.length === 0 && <p className="empty">Nothing matches. Try a country, a city or a kind of music.</p>}
      </section>}

      <footer>Stations come from <a href="https://www.radio-browser.info">Radio Browser</a>, a free public directory. Sound goes straight from each station to you.</footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

type DialStation = Station & { band: Band; freq: number };
const toDial = (list: Station[]): DialStation[] => list.flatMap((station) => { const at = dialOf(station.name); return at ? [{ ...station, ...at }] : []; });

/** The big number, with the station above it. Between stations there is only a number. */
function Readout({ band, station, freq, connecting }: { band: Band; station?: DialStation; freq: number; connecting: boolean }) {
  const [faint, bright] = digits(band, freq);
  return (
    <div className="readout">
      <p className="who"><b>{station ? shortName(station.name) : "Static"}</b><span>{station ? (connecting ? "Tuning in" : station.country) : ""}</span></p>
      <p className="digits" aria-label={`${bright} ${BANDS[band].unit}`}><i>{faint}</i>{bright}</p>
    </div>
  );
}

/** Ticks with the clock, and stays empty until the page is in the browser so the server never guesses. */
function useLocalTime(timezone: string) {
  const [, tick] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => { const start = window.setTimeout(() => setReady(true)); const id = window.setInterval(() => tick((n) => n + 1), 20000); return () => { window.clearTimeout(start); window.clearInterval(id); }; }, []);
  return ready ? getLocalTime(timezone) : "";
}
