'use client'
import './globals.css'

export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · Gezana Solution</title>
        <main className="mx-auto max-w-xl px-6 py-16">
          <h1 className="text-title">The website stopped working</h1>
          <p className="mt-3">Open it again. If it keeps happening, tell the owner.</p>
          <p className="mt-6">
            {/* A plain link on purpose: it loads everything fresh. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="link inline-block py-2 font-semibold" href="/">Open the start page</a>
          </p>
        </main>
      </body>
    </html>
  )
}
