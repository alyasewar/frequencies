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
