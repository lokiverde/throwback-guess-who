'use client'

// Last resort, when even the root layout broke. It cannot count on the site's
// styles or fonts, so everything it needs is right here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#111827', color: '#fff', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <div role="alert" style={{ padding: 24, maxWidth: 340, lineHeight: 1.6 }}>
          <h1 style={{ fontSize: 24, margin: '0 0 8px' }}>This page did not load</h1>
          <p>Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '12px 22px', border: 0, borderRadius: 8, background: '#fff', color: '#111827', fontSize: 15, fontWeight: 700 }}
          >
            Try again
          </button>
          {error.digest && <p style={{ fontSize: 13, opacity: 0.7 }}>Code: {error.digest}</p>}
        </div>
      </body>
    </html>
  )
}
