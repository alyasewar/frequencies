# Frequencies

**A pocket radio for the whole world.** Drag the dial and you're listening to a live station in Dubai, Paris or New York.

![Frequencies: "Find a signal. Follow it anywhere." above an FM-style tuner](docs/screenshot.jpg)

## How it works

- Drag the tuner, or use the left and right arrow keys, to move between stations. **Auto scan** picks one for you.
- Filter by region, by music or everything else, or search for a city or a sound. Star the ones you like.
- Stations come from [Radio Browser](https://www.radio-browser.info), a free community directory, with UAE stations first. If one of its servers is down, the next is tried, and a small built-in list covers the rest.

The numbers on the dial are only for tuning. These are internet streams, so a station's position isn't its real FM frequency, and a stream can go offline at any time.

## Run it

Needs Node 22.13 or newer.

```sh
npm install
npm run dev
npm test      # builds, then checks the rendered page
```

Built with React, TypeScript and [vinext](https://github.com/cloudflare/vinext), which runs Next.js apps on Vite and Cloudflare Workers. The same stream list is meant to feed a car radio on an M5Stack CoreS3.
