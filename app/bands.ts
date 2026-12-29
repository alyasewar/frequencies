// Where a station sits on a real radio. Only the frequency in its own name counts, so nothing is made up.
export type Band = "FM" | "AM";
export const BANDS: Record<Band, { from: number; to: number; step: number; label: number; tick: number; unit: string }> = {
  FM: { from: 87.5, to: 108, step: 0.1, label: 2, tick: 0.5, unit: "MHz" },
  AM: { from: 530, to: 1700, step: 10, label: 100, tick: 25, unit: "kHz" },
};

export function dialOf(name: string): { band: Band; freq: number } | null {
  const fm = /(?:^|[^\d.,])(8[789]|9\d|10[0-8])[.,](\d)(?!\d)/.exec(name);
  if (fm) { const freq = Number(`${fm[1]}.${fm[2]}`); if (freq >= BANDS.FM.from && freq <= BANDS.FM.to) return { band: "FM", freq }; }
  const am = /\bAM\s?(\d{3,4})\b/i.exec(name) ?? /\b(\d{3,4})\s?(?:k?hz\s?)?AM\b/i.exec(name);
  if (am) { const freq = Number(am[1]); if (freq >= BANDS.AM.from && freq <= BANDS.AM.to) return { band: "AM", freq }; }
  return null;
}
/** The name without its frequency, which the dial already shows. */
export function shortName(name: string) {
  const short = name.split(/\s+[-|/]\s+/)[0].replace(/(FM|AM)?\s*\d{2,4}([.,]\d)?\s*(FM|AM|k?hz|mhz)?/gi, " ").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").replace(/^[\s\-–:,.]+|[\s\-–:,.(]+$/g, "");
  return short.length > 1 ? short : name;
}
/** FM as 098.8 and AM as 0810: the leading zero is drawn faintly, as on a real set. */
export const digits = (band: Band, freq: number) => { const text = band === "FM" ? freq.toFixed(1).padStart(5, "0") : String(Math.round(freq)).padStart(4, "0"), lead = text.startsWith("0") ? 1 : 0; return [text.slice(0, lead), text.slice(lead)] as const; };
