# Frequencies

**Spin the Earth to tune the radio.** Wherever the needle lands, you hear a live station from there.

![A station in Germany playing, beside a dotted globe inside a 24-hour ring](docs/screenshot.jpg)

Night mode swaps the colours round:

![The same radio in night mode, tuned to the United States](docs/night.jpg)

Or switch from **Globe** to **Dial** and tune it like an old set:

![A black FM dial with an amber needle, a tuning wheel and the frequency in large digits](docs/dial.jpg)

## How it works

- Drag the globe, flick it, or tap a place. The left and right arrow keys step west and east. **Surprise me** picks one for you.
- The ring is the hour of the day. It turns with the globe, so the needle always shows the sun's time where you're listening. Big dots are in daylight, small ones are in the dark.
- The page takes a colour from the country you're tuned to.
- Filter by region, by music or everything else, or search for a city or a sound. Bookmark the ones you like.
- Stations come from [Radio Browser](https://www.radio-browser.info), a free community directory, with UAE stations first. If one of its servers is down, the next is tried, and a small built-in list covers the rest.

Most stations don't list their own coordinates, so those are placed around the middle of their country. A stream can go offline at any time; if one doesn't answer within nine seconds, the next is tried and the page says so.

### The dial

- Drag the wheel, scroll over it, or press the up and down arrow keys. You hear static between stations, and letting go settles on the nearest one. **Seek** jumps to the next.
- Each bright mark is a real station at its real frequency. Many stations put it in their name ("Dubai Eye 103.8"), so the app reads it from there and leaves out any station that doesn't give one.
- A recent count was 235 stations on FM and 33 on AM, from around the world, so two neighbours on the dial can be an ocean apart.

The coastline is sampled from [Natural Earth](https://www.naturalearthdata.com) (public domain). The type is [Archivo](https://github.com/Omnibus-Type/Archivo).

## The maths behind the globe

- **The globe** is an orthographic projection, the Earth as seen from far away, drawn with a dot for each sampled point of land. A tap runs the projection backwards to find the place under your finger.
- **Day and night** come from the angle between each dot and the point where the sun is overhead.
- **Stations without coordinates** are spread round the middle of their country in a sunflower pattern ([Vogel 1979](https://doi.org/10.1016/0025-5564(79)90080-4)): each one turns 137.5° from the last and moves out by a square root, so none cover each other.

## Run it

Needs Node 22.13 or newer.

```sh
npm install
npm run dev
npm test      # builds, then checks the rendered page
```

Built with React, TypeScript and [vinext](https://github.com/cloudflare/vinext), which runs Next.js apps on Vite and Cloudflare Workers. The same stream list is meant to feed a car radio on an M5Stack CoreS3.
