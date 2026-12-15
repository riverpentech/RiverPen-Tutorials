"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#fcfaf8",
          color: "#292722",
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center", padding: 24 }} role="alert">
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Something went wrong</h1>
          <p style={{ marginTop: 8, fontSize: 14, color: "#6d685f", lineHeight: 1.6 }}>
            RiverPen Tutorials could not load this page. Please try again.
          </p>
          {error.digest && (
            <p style={{ marginTop: 8, fontSize: 11, fontFamily: "monospace", color: "#6d685f" }}>
              Reference: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: 20,
              padding: "10px 20px",
              borderRadius: 8,
              border: "none",
              background: "#2b7fff",
              color: "#fff",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
