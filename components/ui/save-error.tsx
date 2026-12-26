import { ApiError, errorMessage } from '@/lib/api/client'
import { Notice } from './notice'

/** Why a change did not work. It says "Not saved" only when that is sure. */
export function SaveError({ error, title = 'Not saved', text }: { error: unknown; title?: string; text?: string }) {
  const unsure = error instanceof ApiError && error.unsure
  return (
    <Notice tone="error" title={unsure ? 'We do not know if this worked' : title}>
      {text ?? errorMessage(error)}
      {error instanceof ApiError && error.code === 'not_logged_in' && (
        <> <a href="/login" target="_blank" rel="noopener" className="link inline-block py-1 font-semibold">Log in in a new tab</a></>
      )}
    </Notice>
  )
}
