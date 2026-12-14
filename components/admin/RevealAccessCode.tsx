'use client'

import { useState } from 'react'

interface RevealAccessCodeProps {
  code: string
  /** What the code opens, for the buttons' accessible names (an event or project name). */
  label: string
}

/**
 * A protected gallery's access code on the admin list, hidden until BAM presses Show code, with a
 * Copy button, so he can give it to a client who lost it. The code comes from the admin-only
 * `/api/admin/galleries` route; no public route returns it.
 */
export default function RevealAccessCode({ code, label }: RevealAccessCodeProps) {
  const [shown, setShown] = useState(false)
  const [status, setStatus] = useState('')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setStatus('Copied.')
    } catch {
      setStatus('Could not copy. Select the code and copy it by hand.')
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-gray-700">Access code:</span>
      {shown ? (
        <span className="font-mono rounded bg-gray-100 px-2 py-1 text-gray-900 select-all">{code}</span>
      ) : (
        <span className="text-gray-500" aria-hidden="true">••••••••</span>
      )}
      <button
        type="button"
        onClick={() => { setShown(!shown); setStatus('') }}
        aria-label={`${shown ? 'Hide code' : 'Show code'} for ${label}`}
        className="min-h-11 px-3 rounded border border-gray-300 text-gray-700 hover:bg-gray-50"
      >
        {shown ? 'Hide code' : 'Show code'}
      </button>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy code for ${label}`}
        className="min-h-11 px-3 rounded border border-gray-300 text-gray-700 hover:bg-gray-50"
      >
        Copy
      </button>
      <span role="status" aria-live="polite" className="text-gray-600">{status}</span>
    </div>
  )
}
