// A tiny, focused component: it only knows how to render a status dot + label.
// Keeping it separate from App.jsx is a habit worth having on your resume
// project - it shows you decompose UI into single-responsibility pieces
// rather than one giant file.
export default function ConnectionStatus({ connected }) {
  return (
    <div className="connection-status">
      <span className={`status-dot ${connected ? "status-dot--live" : "status-dot--down"}`} />
      <span>{connected ? "Live" : "Reconnecting…"}</span>
    </div>
  );
}
