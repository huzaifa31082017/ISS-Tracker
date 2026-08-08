# ISS Live Tracker

Real-time map of the International Space Station's position, pushed to the
browser over WebSockets and rendered on a Leaflet map with a fading orbit
trail.

## Architecture

```
┌─────────────────────┐        every 3s         ┌───────────────────────┐
│  wheretheiss.at API  │◄────────────────────────│   Node/Express backend │
│  (public, no key)    │────────────────────────►│   + Socket.io server   │
└─────────────────────┘        lat/lon/alt/vel   └───────────┬───────────┘
                                                              │ WebSocket
                                                              │ push
                                              ┌───────────────▼───────────────┐
                                              │   React + Vite frontend        │
                                              │   Leaflet map + telemetry HUD   │
                                              └────────────────────────────────┘
```

**Backend:** Node.js, Express, Socket.io — polls a public satellite-tracking
API on a timer and re-broadcasts every update to all connected browsers over
a WebSocket, plus a plain REST endpoint as a fallback.

**Frontend:** React (Vite), react-leaflet (Leaflet.js), socket.io-client —
renders a dark-themed world map, keeps a rolling trail of the last ~40
positions, and pans smoothly to the satellite's current location.

**Why this shape:** one backend process polls the upstream API once,
regardless of how many browser tabs are watching, and pushes fresh data
instantly instead of making every client re-poll on its own timer. That
push-based, single-source-of-truth pattern is the same one behind things like
live stock tickers or sports scoreboards — worth being able to explain in an
interview.

## Project structure

```
iss-tracker/
├── backend/
│   ├── server.js         # Express + Socket.io server, polling loop
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx        # map, socket connection, trail state
    │   ├── App.css        # dark space theme, HUD styling, animations
    │   ├── main.jsx       # React entry point
    │   └── components/
    │       ├── TelemetryPanel.jsx
    │       └── ConnectionStatus.jsx
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── .env.example
```

## Running it locally

You'll need Node.js 18+ (for built-in `fetch`) installed.

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
This starts the server on `http://localhost:4000`. Visit
`http://localhost:4000/health` in a browser — you should see
`{"status":"ok","hasData":true}` after a couple of seconds.

**2. Frontend** (in a second terminal)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open the URL Vite prints (usually `http://localhost:5173`). You should see
the map, a pulsing cyan marker over the ISS's current position, and a
telemetry panel updating every few seconds.

## Deploying it (so you can put a live link on your resume)

- **Backend:** Render, Railway, or Fly.io all have free/cheap tiers that run
  a long-lived Node process (needed here, since we hold a WebSocket server
  open — this rules out purely serverless platforms like plain Vercel
  functions for the backend). Set the `FRONTEND_ORIGIN` env var to your
  deployed frontend's URL once you have it, so CORS is locked down properly.
- **Frontend:** Vercel or Netlify — set `VITE_BACKEND_URL` to your deployed
  backend's URL as a build-time environment variable, then deploy the
  `frontend/` folder.

## Ideas if you want to extend it further

- Add a second polyline showing the *predicted* next few minutes of orbit
  (the API also exposes a `/positions` endpoint for future timestamps).
  Great for talking about client-side extrapolation.
- Add a small "next visible pass over your location" feature using the
  browser's geolocation API — turns this from a viewer into a personalized
  tool.
- Swap the polling loop for a message queue (e.g. Redis pub/sub) if you ever
  wanted multiple backend instances behind a load balancer to share one
  upstream poll — good talking point on horizontal scaling even if you don't
  build it.

## For your resume

Something like:

> Built a full-stack real-time satellite tracker (React, Node.js,
> WebSockets) that polls a public API server-side and pushes live position
> updates to all connected clients, rendering a live-updating map with a
> historical ground-track trail.

Talking points if asked about it in an interview: why you chose push
(WebSockets) over client-side polling, how the backend acts as a single
upstream client regardless of visitor count, and the reshaping layer that
decouples your frontend's data shape from the third-party API's.
