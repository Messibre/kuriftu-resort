import 'server-only'

/** Reads a body, but stops as soon as it is too large. null means too large. */
export async function readLimited(request: Request, most: number): Promise<string | null> {
  if (Number(request.headers.get('content-length') ?? 0) > most) return null
  if (!request.body) return ''
  const parts: Uint8Array[] = []
  let size = 0
  // Leaving the loop also stops the upload.
  for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.byteLength
    if (size > most) return null
    parts.push(part)
  }
  return Buffer.concat(parts).toString('utf8')
}
