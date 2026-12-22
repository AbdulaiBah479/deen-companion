// One retry for temporary failures of a public read. Respect provider rate limits.
export async function publicGet(url: string, options: Pick<RequestInit, 'headers' | 'next'>, timeout: number) {
  const request = () => fetch(url, { ...options, signal: AbortSignal.timeout(timeout) })
  try {
    const first = await request()
    if (![502, 503, 504].includes(first.status) || first.headers.has('retry-after')) return first
    await first.body?.cancel()
  } catch (error) {
    if (!(error instanceof TypeError) && !(error instanceof Error && error.name === 'TimeoutError')) throw error
  }
  await new Promise(resolve => setTimeout(resolve, 1100))
  return request()
}
