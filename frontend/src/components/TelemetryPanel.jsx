import ConnectionStatus from "./ConnectionStatus.jsx";

// Small pure formatting helpers. Pulled out of the JSX so the render logic
// below stays readable - a common pattern once components start doing real
// unit conversions/formatting.
const formatCoord = (value, positiveLabel, negativeLabel) => {
  if (value === null || value === undefined) return "—";
  const label = value >= 0 ? positiveLabel : negativeLabel;
  return `${Math.abs(value).toFixed(4)}° ${label}`;
};

export default function TelemetryPanel({ position, connected }) {
  return (
    <div className="telemetry-panel">
      <div className="telemetry-header">
        <span className="telemetry-eyebrow">ISS · NORAD 25544</span>
        <ConnectionStatus connected={connected} />
      </div>

      {!position ? (
        <p className="telemetry-loading">Acquiring signal…</p>
      ) : (
        <dl className="telemetry-grid">
          <div className="telemetry-row">
            <dt>Latitude</dt>
            <dd>{formatCoord(position.latitude, "N", "S")}</dd>
          </div>
          <div className="telemetry-row">
            <dt>Longitude</dt>
            <dd>{formatCoord(position.longitude, "E", "W")}</dd>
          </div>
          <div className="telemetry-row">
            <dt>Altitude</dt>
            <dd>{position.altitudeKm.toFixed(1)} km</dd>
          </div>
          <div className="telemetry-row">
            <dt>Velocity</dt>
            <dd>{position.velocityKmh.toFixed(0)} km/h</dd>
          </div>
          <div className="telemetry-row">
            <dt>Visibility</dt>
            <dd className={`visibility-pill visibility-pill--${position.visibility}`}>
              {position.visibility}
            </dd>
          </div>
          <div className="telemetry-row">
            <dt>Last update</dt>
            <dd>{new Date(position.timestamp).toLocaleTimeString()}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
