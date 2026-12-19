// A middle point for each country, used when a station lists no coordinates of its own.
export const PLACES: Record<string, [number, number]> = {
  AE: [24.4, 54.4], QA: [25.3, 51.5], BH: [26.1, 50.5], KW: [29.4, 47.9], OM: [23.6, 58.4], SA: [24.7, 46.7],
  GB: [52.5, -1.5], IE: [53.3, -7.7], FR: [47, 2.5], DE: [51, 10.4], ES: [40.2, -3.7], IT: [42.8, 12.6], PT: [39.5, -8.2], NL: [52.2, 5.5], BE: [50.6, 4.6],
  SE: [60, 15], NO: [60.5, 9], FI: [62, 26], DK: [56, 9.5], CH: [46.8, 8.2], AT: [47.6, 14.1], PL: [52, 19.4], CZ: [49.8, 15.5], SK: [48.7, 19.7], HU: [47.2, 19.5],
  RO: [45.9, 25], BG: [42.7, 25.5], GR: [39, 22], HR: [45.1, 15.5], RS: [44, 21], SI: [46.1, 14.8], UA: [49, 32], RU: [55.7, 37.6], TR: [39, 35], EE: [58.7, 25.5], LV: [56.9, 24.9], LT: [55.3, 23.9],
  US: [39.5, -98.4], CA: [50, -97], MX: [23.6, -102.5], AR: [-35.4, -65.2], BR: [-14.2, -51.9], CL: [-35.7, -71.5], CO: [4.6, -74.1], PE: [-9.2, -75], VE: [7, -66], UY: [-32.5, -55.8], EC: [-1.5, -78.5], CU: [21.5, -79], DO: [18.8, -70.2], JM: [18.1, -77.3],
  JP: [36.2, 138.2], KR: [36.5, 127.9], CN: [35, 104], TW: [23.7, 121], HK: [22.3, 114.2], IN: [21, 78.5], PK: [30.4, 69.3], LK: [7.5, 80.7], BD: [23.7, 90.4], SG: [1.35, 103.8], MY: [4, 102], TH: [15.5, 101], ID: [-6.2, 106.8], PH: [13, 122], VN: [16, 107.8], KZ: [48, 67],
  IR: [32.4, 53.7], IQ: [33.2, 43.7], IL: [31.5, 34.9], JO: [31, 36.5], LB: [33.9, 35.8], SY: [35, 38.5],
  ZA: [-29, 25], NG: [9.1, 8.7], KE: [0.2, 37.9], GH: [7.9, -1], MA: [31.8, -7.1], EG: [26.8, 30.8], TN: [34, 9.6], DZ: [28, 2.6], ET: [9.1, 40.5], UG: [1.4, 32.3], TZ: [-6.4, 34.9], SN: [14.5, -14.5],
  AU: [-25.3, 134], NZ: [-41, 174],
};

/** Where to draw a station. Stations sharing a country are fanned out so each can be picked. */
export function placeOf(code: string, lat: number | null, lon: number | null, index: number): [number, number] | null {
  if (lat !== null && lon !== null && (lat || lon)) return [lat, lon];
  if (!PLACES[code]) return null;
  const [a, b] = PLACES[code];
  const turn = index * 2.399963;
  const reach = 1 + Math.sqrt(index % 24) * 0.9;
  return [a + Math.sin(turn) * reach, b + Math.cos(turn) * reach];
}
