import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the world radio tuner", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Frequencies — World Radio<\/title>/i);
  assert.match(html, /Find a signal\./i);
  assert.match(html, /Drag to tune/i);
  assert.match(html, />Dial</);
  assert.match(html, /Station guide/i);
  assert.match(html, /Dubai Eye/i);
  assert.match(html, /NTS Radio/i);
  assert.doesNotMatch(html, /Pocket Loops|starter loading skeleton|Your site is taking shape/i);
});

test("keeps the radio controls and station catalogue in the page source", async () => {
  const [page, globe, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globe.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(globe, /role="slider"/);
  assert.match(globe, /handlePointerMove/);
  assert.match(page, /Surprise me/);
  assert.match(page, /toggleFavorite/);
  assert.match(page, /STATIONS/);
  assert.match(layout, /Frequencies — World Radio/);
  assert.match(layout, /pocket radio for long roads/i);
  assert.ok(await readFile(new URL("../app/globals.css", import.meta.url), "utf8"));
});

test("a station goes on the dial only by the frequency in its own name", async () => {
  const { dialOf, digits, shortName } = await import("../app/bands.ts");
  assert.deepEqual(dialOf("Dubai Eye 103.8"), { band: "FM", freq: 103.8 });
  assert.deepEqual(dialOf("KISS 98,8 FM"), { band: "FM", freq: 98.8 });
  assert.deepEqual(dialOf("Radio Reloj Cuba 950 AM"), { band: "AM", freq: 950 });
  assert.deepEqual(dialOf("Caracol - 100.9 FM / 810 AM"), { band: "FM", freq: 100.9 });
  for (const name of ["NTS Radio", "Radio 1", "80s80s", "Hits 128", "Channel 198.8", "AM 200"]) assert.equal(dialOf(name), null, name);
  assert.deepEqual(digits("FM", 98.8), ["0", "98.8"]); assert.deepEqual(digits("FM", 103.8), ["", "103.8"]); assert.deepEqual(digits("AM", 810), ["0", "810"]);
  assert.equal(shortName("Dubai Eye 103.8"), "Dubai Eye"); assert.equal(shortName("KISS 98.8 FM"), "KISS");
});
