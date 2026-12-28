'use client'

import { useEffect } from 'react'

// Shown in place of a page that broke. Takes the site's own colors and font.
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main role="alert" style={{ maxWidth: 520, margin: '0 auto', padding: '96px 24px', textAlign: 'center', lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, margin: '0 0 12px' }}>This page did not load</h1>
      <p style={{ margin: '0 0 24px' }}>Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{ padding: '12px 22px', border: '1px solid currentColor', borderRadius: 8, background: 'transparent', color: 'inherit', font: 'inherit', fontWeight: 700, cursor: 'pointer' }}
      >
        Try again
      </button>
      {error.digest && <p style={{ margin: '20px 0 0', fontSize: 13, opacity: 0.7 }}>Code: {error.digest}</p>}
    </main>
  )
}
