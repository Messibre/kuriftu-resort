'use client'
import { useState, type FormEvent } from 'react'
import { ApiError, api, errorMessage, fieldErrors } from './api/client'

/** For the small forms outside the login. They do not load the query library. */
export function usePost<Result>(path: string, onDone: (result: Result) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const send = async (event: FormEvent, body: Record<string, string>) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      onDone(await api.post<Result>(path, body))
    } catch (problem) {
      setError(problem)
      setBusy(false)
    }
  }
  const fields = fieldErrors(error)
  return {
    busy, send, fields,
    /** The message to show above the button, when no single field explains it. */
    message: error && Object.keys(fields).length === 0 ? errorMessage(error) : null,
    code: error instanceof ApiError ? error.code : null,
  }
}
