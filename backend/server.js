// server.js
//
// WHAT THIS FILE DOES
// --------------------
// 1. Starts an Express HTTP server (for a simple REST endpoint + health check).
// 2. Attaches Socket.io to that same server (for real-time, push-based updates).
// 3. Every few seconds, fetches the ISS's current position from a free public API.
// 4. Broadcasts that position to every connected browser over a WebSocket.
//
// WHY A BACKEND AT ALL, IF THE FRONTEND COULD JUST CALL THE ISS API DIRECTLY?
// ----------------------------------------------------------------------------
// You could call the public API straight from the browser. But that has two
// real-world problems that a backend solves, and are worth understanding for
// an interview:
//   - Rate limiting: if you have 1,000 users, that's 1,000 separate polling
//     loops hammering a free third-party API. A backend polls ONCE and fans
//     the result out to everyone -> 1 upstream request no matter how many
//     users are watching.
//   - Push vs. pull: browsers polling on an interval waste requests and add
//     latency (up to one full interval of staleness). A WebSocket lets the
//     server PUSH the instant it has fresh data.
// This is the same "single source of truth, fan-out to many clients" pattern
// used in real production systems (stock tickers, live sports scores, chat).

import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

const PORT = process.env.PORT || 4000;
// How often we ask the upstream API for a new position. wheretheiss.at is a
// free, no-API-key service. Being polite to it (every 3-5s) avoids hammering it.
const POLL_INTERVAL_MS = 3000;
const ISS_API_URL = "https://api.wheretheiss.at/v1/satellites/25544"; // 25544 = ISS's NORAD ID

const app = express();
app.use(cors()); // allow the frontend (different origin in dev) to call us
app.use(express.json());

// Wrap the plain Express app in a raw http server so Socket.io can share the
// same port instead of needing a second server/process.
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_ORIGIN || "*", // lock this down to your real frontend URL in production
    methods: ["GET", "POST"],
  },
});

// In-memory cache of the latest known position. This is our "single source of
// truth" that both the REST endpoint and new WebSocket connections read from,
// so a client never has to wait for the next poll tick just to see *something*.
let latestPosition = null;
let lastError = null;

async function fetchIssPosition() {
  const response = await fetch(ISS_API_URL);
  if (!response.ok) {
    throw new Error(`ISS API responded with status ${response.status}`);
  }
  const data = await response.json();

  // Reshape the upstream payload into the exact shape our frontend wants.
  // Doing this on the backend means the frontend never needs to change if
  // the upstream API's field names change - only this one function does.
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    altitudeKm: data.altitude,
    velocityKmh: data.velocity,
    visibility: data.visibility, // "daylight" or "eclipsed"
    timestamp: data.timestamp * 1000, // seconds -> ms, JS Date wants ms
  };
}

async function pollLoop() {
  try {
    latestPosition = await fetchIssPosition();
    lastError = null;
    // Push to every connected client immediately.
    io.emit("iss-update", latestPosition);
  } catch (err) {
    lastError = err.message;
    console.error("Failed to fetch ISS position:", err.message);
  }
}

// Kick off the very first fetch immediately (don't make the first user wait
// POLL_INTERVAL_MS before seeing anything), then keep polling on a timer.
pollLoop();
setInterval(pollLoop, POLL_INTERVAL_MS);

// --- REST endpoints -------------------------------------------------------

// Simple health check - useful once this is deployed, so a host (Render,
// Railway, etc.) or an uptime monitor can confirm the service is alive.
app.get("/health", (req, res) => {
  res.json({ status: "ok", hasData: latestPosition !== null, lastError });
});

// A plain REST fallback. Not strictly needed since WebSockets deliver the
// live stream, but it's good practice to expose a request/response endpoint
// too - e.g. for a curl check, a server-side render, or a client that can't
// use WebSockets for some reason.
app.get("/api/location", (req, res) => {
  if (!latestPosition) {
    return res.status(503).json({ error: "No position fetched yet" });
  }
  res.json(latestPosition);
});

// --- WebSocket connection handling ----------------------------------------

io.on("connection", (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // The moment someone connects, immediately hand them the last known
  // position rather than making them wait for the next poll tick.
  if (latestPosition) {
    socket.emit("iss-update", latestPosition);
  }

  socket.on("disconnect", () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`ISS tracker backend listening on http://localhost:${PORT}`);
});
