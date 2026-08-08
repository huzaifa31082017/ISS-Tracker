import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { io } from "socket.io-client";
import TelemetryPanel from "./components/TelemetryPanel.jsx";

// Where the backend lives. In dev this is your local Express server; once
// deployed, set VITE_BACKEND_URL as a build-time env var to point at the
// deployed backend instead (see the README).
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:4000";

// How many past positions to keep for the fading "orbit trail" behind the
// satellite. At a 3s poll interval, 40 points is ~2 minutes of ground track.
const MAX_TRAIL_LENGTH = 40;

// A custom marker built from plain HTML/CSS instead of an image file. The
// outer ring is animated with a CSS pulse (see App.css) - this is the
// "signature" visual element of the whole app: a live radar-style ping that
// makes it obvious at a glance that the dot is moving in real time.
const issIcon = L.divIcon({
  className: "iss-marker",
  html: `<div class="iss-marker__pulse"></div><div class="iss-marker__dot"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// A tiny helper component that lives *inside* the MapContainer so it can call
// react-leaflet's useMap() hook, then re-centers the map whenever a new
// position arrives. Smooth panning (rather than an instant jump) is what
// makes the map feel "alive" rather than just re-rendering.
function RecenterOnMove({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.panTo([position.latitude, position.longitude], { animate: true, duration: 1 });
    }
  }, [position, map]);
  return null;
}

export default function App() {
  const [position, setPosition] = useState(null);
  const [connected, setConnected] = useState(false);
  const trailRef = useRef([]); // mutable buffer, mirrored into state below
  const [trail, setTrail] = useState([]);

  useEffect(() => {
    // socket.io-client handles the WebSocket handshake, automatic
    // reconnection with backoff, and falls back to HTTP long-polling if a
    // network in between blocks raw WebSockets - all things you'd otherwise
    // have to hand-roll with the plain WebSocket API.
    const socket = io(BACKEND_URL, {
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("iss-update", (data) => {
      setPosition(data);

      // Append to the trail buffer, capped at MAX_TRAIL_LENGTH so memory and
      // the polyline's point count don't grow forever during a long session.
      trailRef.current = [...trailRef.current, [data.latitude, data.longitude]].slice(
        -MAX_TRAIL_LENGTH
      );
      setTrail(trailRef.current);
    });

    // Clean up the socket when the component unmounts (e.g. hot reload in
    // dev) so we don't leak connections.
    return () => socket.disconnect();
  }, []);

  return (
    <div className="app-shell">
      <MapContainer
        center={[20, 0]}
        zoom={3}
        minZoom={2}
        worldCopyJump
        zoomControl={false}
        attributionControl={false}
        className="map"
      >
        {/* CartoDB's free dark-matter tiles - a night-sky-appropriate basemap
            that doesn't compete with the cyan trail/marker for attention. */}
        <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />

        {trail.length > 1 && (
          <Polyline positions={trail} pathOptions={{ color: "#5ee7ff", weight: 2, opacity: 0.55 }} />
        )}

        {position && (
          <>
            <Marker position={[position.latitude, position.longitude]} icon={issIcon} />
            <RecenterOnMove position={position} />
          </>
        )}
      </MapContainer>

      <TelemetryPanel position={position} connected={connected} />
    </div>
  );
}
