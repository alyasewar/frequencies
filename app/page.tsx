"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Region = "Gulf" | "Europe" | "Americas" | "Asia" | "Africa";
type Category = "music" | "everything";
type Station = {
  id: string;
  name: string;
  city: string;
  country: string;
  code: string;
  region: Region | "Worldwide";
  tuning: number;
  genre: string;
  color: string;
  accent: string;
  timezone: string;
  listeners: string;
  streamUrl: string;
  codec: string;
  bitrate: number;
  lat: number | null;
  lon: number | null;
};

const FALLBACK_STATIONS: Station[] = [
  { id: "mirchi-dubai", name: "Radio Mirchi Dubai", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", tuning: 90.3, genre: "Hindi · Bollywood · music", color: "#f18d5b", accent: "#ffd3a8", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://eu8.fastcast4u.com/proxy/clyedupq/?mp=/1", codec: "MP3", bitrate: 128, lat: 25.2, lon: 55.3 },
  { id: "dj-dubai", name: "DJ Radio Dubai", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", tuning: 95.0, genre: "Dance · electronic · music", color: "#b79be8", accent: "#eadfff", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://listen.radioking.com/radio/623812/stream/685903", codec: "MP3", bitrate: 128, lat: 25.2, lon: 55.3 },
  { id: "dubai-eye", name: "Dubai Eye 103.8", city: "Dubai", country: "United Arab Emirates", code: "AE", region: "Gulf", tuning: 103.8, genre: "Talk · culture · stories", color: "#e98eaa", accent: "#ffd5e1", timezone: "Asia/Dubai", listeners: "LIVE", streamUrl: "https://gbradio.cdn.tibus.net/U105?aw_0_1st.playerId=wireless-website&_=477645", codec: "AAC", bitrate: 96, lat: 25.2, lon: 55.3 },
  { id: "nts-radio", name: "NTS Radio", city: "London", country: "United Kingdom", code: "GB", region: "Europe", tuning: 99.1, genre: "Eclectic · underground · music", color: "#79b8c7", accent: "#d7f1f0", timezone: "Europe/London", listeners: "LIVE", streamUrl: "https://stream-relay-geo.ntslive.co.uk/stream", codec: "MP3", bitrate: 128, lat: 51.5, lon: -0.1 },
  { id: "fip", name: "FIP", city: "Paris", country: "France", code: "FR", region: "Europe", tuning: 105.1, genre: "Jazz · soul · discovery", color: "#e5b75b", accent: "#fff0ba", timezone: "Europe/Paris", listeners: "LIVE", streamUrl: "https://icecast.radiofrance.fr/fip-hifi.aac", codec: "AAC", bitrate: 192, lat: 48.9, lon: 2.3 },
  { id: "wnyc", name: "WNYC", city: "New York", country: "United States", code: "US", region: "Americas", tuning: 93.9, genre: "Public radio · ideas", color: "#8da7e5", accent: "#dce6ff", timezone: "America/New_York", listeners: "LIVE", streamUrl: "https://fm939.wnyc.org/wnycfm", codec: "MP3", bitrate: 128, lat: 40.7, lon: -74.0 },
];

const REGIONS: Array<"All" | Region> = ["All", "Gulf", "Europe", "Americas", "Asia", "Africa"];
const MIN_FREQUENCY = 76.0;
const MAX_FREQUENCY = 108.0;
const COLORS = ["#f18d5b", "#b79be8", "#79b8c7", "#e5b75b", "#8da7e5", "#82b29c", "#d58bb4"];

function clamp(value: number, min: number, max: number) { return Math.min(Math.max(value, min), max); }
function getLocalTime(timezone: string) { try { return new Intl.DateTimeFormat("en", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()); } catch { return "--:--"; } }
function slug(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function regionFor(code: string): Station["region"] { return code === "AE" ? "Gulf" : "Worldwide"; }
function normalizeStation(value: { id?: string; name?: string; code?: string; country?: string; region?: string; genre?: string; streamUrl?: string; codec?: string; bitrate?: number; lat?: number | null; lon?: number | null; listeners?: number | string }, index: number): Station {
  const fallback = FALLBACK_STATIONS[index % FALLBACK_STATIONS.length];
  const name = String(value.name || "Unnamed station");
  const code = String(value.code || "WW");
  const tuning = clamp(76 + ((index * 7.3) % 31.5), MIN_FREQUENCY, MAX_FREQUENCY);
  return { id: String(value.id || `${slug(name)}-${index}`), name, city: code === "AE" ? "Dubai / UAE" : String(value.country || "Worldwide"), country: String(value.country || "Worldwide"), code, region: (value.region || regionFor(code)) as Station["region"], tuning, genre: String(value.genre || "Radio"), color: COLORS[index % COLORS.length], accent: fallback.accent, timezone: code === "AE" ? "Asia/Dubai" : "UTC", listeners: value.listeners ? String(value.listeners) : "LIVE", streamUrl: String(value.streamUrl || ""), codec: String(value.codec || "UNKNOWN").toUpperCase(), bitrate: Number(value.bitrate || 0), lat: typeof value.lat === "number" ? value.lat : null, lon: typeof value.lon === "number" ? value.lon : null };
}

function SignalBars({ active }: { active: boolean }) {
  return <span className={`signal-bars ${active ? "is-live" : ""}`} aria-label={active ? "Live stream" : "Signal unavailable"}><i /><i /><i /><i /></span>;
}

export default function Home() {
  const [category, setCategory] = useState<Category>("music");
  const [stations, setStations] = useState<Station[]>(FALLBACK_STATIONS);
  const [selectedId, setSelectedId] = useState("mirchi-dubai");
  const [region, setRegion] = useState<"All" | Region>("All");
  const [query, setQuery] = useState("");
  const [frequency, setFrequency] = useState(90.3);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(72);
  const [favorites, setFavorites] = useState<string[]>(["mirchi-dubai", "nts-radio"]);
  const [nightMode, setNightMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const dragRef = useRef<{ pointerId: number; x: number; start: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selected = stations.find((station) => station.id === selectedId) ?? stations[0] ?? FALLBACK_STATIONS[0];
  const filteredStations = useMemo(() => stations.filter((station) => {
    const matchesRegion = region === "All" || station.region === region;
    const haystack = `${station.name} ${station.city} ${station.country} ${station.genre}`.toLowerCase();
    return matchesRegion && haystack.includes(query.toLowerCase());
  }), [query, region, stations]);

  const showToast = useCallback((message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2400); }, []);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    setPlaying(false);
  }, []);

  const playStation = useCallback(async (station: Station) => {
    if (!station.streamUrl) { showToast("This directory entry has no playable stream"); return; }
    if (!audioRef.current) {
      const nextAudio = new Audio();
      nextAudio.preload = "none";
      audioRef.current = nextAudio;
    }
    const audio = audioRef.current;
    audio.volume = muted ? 0 : volume / 100;
    const candidates = [station, ...stations.filter((candidate) => candidate.id !== station.id && candidate.streamUrl)].slice(0, 4);
    for (const candidate of candidates) {
      audio.src = candidate.streamUrl;
      try {
        await audio.play();
        setSelectedId(candidate.id);
        setFrequency(candidate.tuning);
        setPlaying(true);
        showToast(`Live: ${candidate.name} · ${candidate.codec}`);
        return;
      } catch {
        audio.pause();
      }
    }
    setPlaying(false);
    showToast("No playable live stream responded — try another station");
  }, [muted, showToast, stations, volume]);

  useEffect(() => () => { audioRef.current?.pause(); }, []);
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = muted ? 0 : volume / 100;
  }, [muted, volume]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/stations?category=${category}&region=${region}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("directory unavailable")))
      .then((payload) => {
        if (cancelled) return;
        const next = Array.isArray(payload.stations) ? payload.stations.map(normalizeStation) : [];
        if (next.length) { setStations(next); setSelectedId(next[0].id); setFrequency(next[0].tuning); }
        else { setStations(FALLBACK_STATIONS); showToast("Using saved live stations while the directory reconnects"); }
      })
      .catch(() => { if (!cancelled) { setStations(FALLBACK_STATIONS); showToast("Radio Browser is offline — saved live stations remain available"); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [category, region, showToast]);

  const tuneTo = useCallback((station: Station) => {
    setSelectedId(station.id);
    setFrequency(station.tuning);
    void playStation(station);
  }, [playStation]);

  const selectByOffset = useCallback((offset: number) => {
    const list = filteredStations.length ? filteredStations : stations;
    const index = Math.max(0, list.findIndex((station) => station.id === selectedId));
    tuneTo(list[(index + offset + list.length) % list.length]);
  }, [filteredStations, selectedId, stations, tuneTo]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { pointerId: event.pointerId, x: event.clientX, start: frequency }; };
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => { if (!dragRef.current) return; const delta = (event.clientX - dragRef.current.x) * 0.038; setFrequency(Number(clamp(dragRef.current.start + delta, MIN_FREQUENCY, MAX_FREQUENCY).toFixed(1))); };
  const handlePointerUp = () => {
    dragRef.current = null;
    const list = filteredStations.length ? filteredStations : stations;
    const nearest = list.reduce((best, station) => Math.abs(station.tuning - frequency) < Math.abs(best.tuning - frequency) ? station : best, list[0]);
    if (nearest && Math.abs(nearest.tuning - frequency) < 0.8) tuneTo(nearest);
  };
  const togglePlay = () => playing ? stopAudio() : void playStation(selected);
  const switchCategory = (next: Category) => { stopAudio(); setCategory(next); };
  const switchRegion = (next: "All" | Region) => { stopAudio(); setRegion(next); };
  const toggleFavorite = (stationId = selected.id) => setFavorites((value) => value.includes(stationId) ? value.filter((id) => id !== stationId) : [...value, stationId]);
  const frequencyPercent = ((frequency - MIN_FREQUENCY) / (MAX_FREQUENCY - MIN_FREQUENCY)) * 100;
  const stationPercent = ((selected.tuning - MIN_FREQUENCY) / (MAX_FREQUENCY - MIN_FREQUENCY)) * 100;

  return (
    <main className={nightMode ? "night-mode" : ""}>
      <header className="radio-header">
        <a className="radio-brand" href="#tuner" aria-label="Frequencies home"><span className="brand-symbol"><i /><i /><i /></span><span><strong>frequencies</strong><small>WORLD RADIO · S3</small></span></a>
        <div className="header-center"><span className="status-light" /> <span>{playing ? "ON AIR" : "STANDBY"}</span><b>·</b><span>{loading ? "SYNCING DIRECTORY" : "RADIO BROWSER · LIVE"}</span></div>
        <div className="header-actions"><button className="icon-button" onClick={() => setNightMode(!nightMode)} aria-label="Toggle night mode">{nightMode ? "☼" : "☾"}</button><button className="about-button" onClick={() => showToast("Drag the dial, then listen to the live stream")}>HOW IT WORKS <span>↗</span></button></div>
      </header>

      <section className="tuner-stage" id="tuner">
        <div className="stage-copy"><p className="overline">REAL INTERNET RADIO · NO SYNTHETIC AUDIO</p><h1>Find a signal.<br /><em>Follow it anywhere.</em></h1><p className="intro">Tune live stations from Radio Browser, with UAE signals surfaced first when they are available. The same stream model is used by the CoreS3 car radio.</p></div>
        <div className="world-orbit" aria-hidden="true"><span className="orbit-line orbit-a" /><span className="orbit-line orbit-b" /><span className="orbit-line orbit-c" />{stations.map((station, index) => <i className={`map-dot ${station.id === selected.id ? "selected-dot" : ""}`} key={station.id} style={{ "--x": `${10 + ((index * 31) % 78)}%`, "--y": `${16 + ((index * 47) % 68)}%`, "--dot-color": station.color } as React.CSSProperties} />)}<span className="world-label">LIVE<br />FROM<br /><b>EVERYWHERE</b></span></div>
      </section>

      <section className="radio-console" aria-label="Radio tuner">
        <div className="console-topline"><span>FM-STYLE STREAM TUNER</span><span className="console-rule" /><span>CH {String(Math.max(1, (filteredStations.findIndex((station) => station.id === selected.id) + 1))).padStart(2, "0")}</span><span className="console-right">DRAG TO TUNE <b>← →</b></span></div>
        <div className="frequency-display"><div className="display-station"><span className="display-kicker">NOW RECEIVING · {selected.codec}{selected.bitrate ? ` · ${selected.bitrate} KBPS` : ""}</span><strong>{selected.name}</strong><small>{selected.city}, {selected.country}</small></div><div className="frequency-number"><span>{selected.codec === "MP3" || selected.codec === "AAC" ? "LIVE" : frequency.toFixed(1)}</span><small>{selected.codec === "MP3" || selected.codec === "AAC" ? "STREAM" : "MHz"}</small></div><div className="display-signal"><SignalBars active={playing} /><small>{playing ? "STREAM PLAYING" : "PRESS PLAY"}</small></div></div>
        <div className="dial-wrap"><div className="dial-labels"><span>76</span><span>88</span><span>100</span><span>108</span></div><div className="dial" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} role="slider" aria-label="Station tuner" aria-valuemin={MIN_FREQUENCY} aria-valuemax={MAX_FREQUENCY} aria-valuenow={frequency} tabIndex={0} onKeyDown={(event) => { if (event.key === "ArrowLeft") selectByOffset(-1); if (event.key === "ArrowRight") selectByOffset(1); }}><div className="dial-track" /><div className="dial-ticks">{Array.from({ length: 65 }, (_, index) => <i className={index % 4 === 0 ? "major" : ""} key={index} />)}</div><div className="dial-station-marker" style={{ left: `${stationPercent}%`, background: selected.color }}><span>{selected.city}</span></div><div className="dial-needle" style={{ left: `${frequencyPercent}%` }}><span /></div><div className="dial-cursor"><span>DRAG</span><b>↔</b></div></div><div className="dial-help">Touch and slide across the scale to explore live streams</div></div>
        <div className="transport-controls"><button className="transport-step" onClick={() => selectByOffset(-1)} aria-label="Previous station">←</button><button className={`main-play ${playing ? "playing" : ""}`} onClick={togglePlay} aria-label={playing ? "Pause radio" : "Play radio"}><span>{playing ? "Ⅱ" : "▶"}</span></button><button className="transport-step" onClick={() => selectByOffset(1)} aria-label="Next station">→</button><div className="volume-control"><button onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"}>{muted ? "×" : "⌁"}</button><input aria-label="Volume" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={(event) => { setMuted(false); setVolume(Number(event.target.value)); }} /><span>{muted ? 0 : volume}</span></div></div>
      </section>

      <section className="station-explorer" id="stations">
        <div className="explorer-header"><div><p className="overline">RADIO BROWSER DIRECTORY</p><h2>Station guide</h2></div><div className="explorer-tools"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a city or sound" aria-label="Find a city or sound" /></label><button className="scan-button" onClick={() => { const next = filteredStations[Math.floor(Math.random() * Math.max(1, filteredStations.length))] || selected; tuneTo(next); }}>AUTO SCAN <span>◌</span></button></div></div>
        <div className="region-filter category-filter" role="tablist" aria-label="Radio content type"><button className={category === "music" ? "active" : ""} onClick={() => switchCategory("music")} role="tab" aria-selected={category === "music"}>MUSIC</button><button className={category === "everything" ? "active" : ""} onClick={() => switchCategory("everything")} role="tab" aria-selected={category === "everything"}>EVERYTHING ELSE</button></div>
        <div className="region-filter" role="tablist" aria-label="Filter station regions">{REGIONS.map((item) => <button key={item} className={region === item ? "active" : ""} onClick={() => switchRegion(item)} role="tab" aria-selected={region === item}>{item}</button>)}</div>
        <div className="station-grid">{filteredStations.map((station) => <article className={`station-card ${selected.id === station.id ? "selected" : ""}`} key={station.id} onClick={() => tuneTo(station)} style={{ "--station-color": station.color, "--station-accent": station.accent } as React.CSSProperties}><div className="station-card-top"><span className="station-code">{station.code} · {station.codec}</span><button className={`favorite ${favorites.includes(station.id) ? "saved" : ""}`} onClick={(event) => { event.stopPropagation(); toggleFavorite(station.id); }} aria-label={`${favorites.includes(station.id) ? "Remove" : "Add"} ${station.name} favorite`}>{favorites.includes(station.id) ? "★" : "☆"}</button></div><div className="station-frequency">{station.codec === "MP3" || station.codec === "AAC" ? "LIVE" : station.tuning.toFixed(1)} <small>{station.codec === "MP3" || station.codec === "AAC" ? station.codec : "FM"}</small></div><h3>{station.name}</h3><p>{station.city} · {station.genre}</p><div className="card-footer"><span><i /> {getLocalTime(station.timezone)} local</span><span>{station.listeners} {station.listeners === "LIVE" ? "stream" : "listening"}</span></div></article>)}</div>
        {filteredStations.length === 0 && <div className="empty-state">No live signals found. Try another city, region, or tab.</div>}
      </section>

      <footer className="radio-footer"><span>FREQUENCIES / S3</span><span>REAL STREAMS · MP3 FIRST · AAC LATER</span><span><i className="status-light" /> {playing ? "SIGNAL ACTIVE" : "READY TO EXPLORE"}</span></footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
