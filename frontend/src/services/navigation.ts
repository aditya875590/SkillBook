/** Only application-relative destinations survive authentication. */
export function safeDestination(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return '/'
  try {
    const url = new URL(value, 'https://skillbook.invalid')
    if (url.origin !== 'https://skillbook.invalid' || /^\/(login|register)(\/|$)/.test(url.pathname)) return '/'
    return url.pathname + url.search + url.hash
  } catch { return '/' }
}

export function authUrl(destination: string, page = 'login'): string {
  return `/${page}?${new URLSearchParams({ returnTo: safeDestination(destination) })}`
}
