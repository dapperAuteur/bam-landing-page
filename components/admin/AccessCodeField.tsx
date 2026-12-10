'use client'

import { ACCESS_CODE_HINT, MIN_ACCESS_CODE_LENGTH, generateAccessCode } from '@/lib/access/rules'

interface AccessCodeFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** Require Password is on, so the code may not be empty. */
  required?: boolean
  label?: string
}

/**
 * The admin access-code input for galleries and portal projects. The server applies the same
 * rule (lib/access/rules.ts): a new or changed code needs MIN_ACCESS_CODE_LENGTH characters.
 * minLength only fires on a value typed in this form, so an older, shorter code that is left
 * alone still saves.
 */
export default function AccessCodeField({ id, value, onChange, required = false, label = 'Access Code' }: AccessCodeFieldProps) {
  const hintId = `${id}-hint`
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label}{required ? '' : ' (Optional)'}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 font-mono"
          placeholder={required ? `At least ${MIN_ACCESS_CODE_LENGTH} characters` : 'Leave empty for no password'}
          minLength={MIN_ACCESS_CODE_LENGTH}
          required={required}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={hintId}
        />
        <button
          type="button"
          onClick={() => onChange(generateAccessCode())}
          className="shrink-0 px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50"
        >
          Generate code
        </button>
      </div>
      <p id={hintId} className="text-xs text-gray-500 mt-1">{ACCESS_CODE_HINT}</p>
    </div>
  )
}
