import type { TutorSearchParams } from '../types'

export const TUTOR_SORT_OPTIONS = [
  ['rating_desc', 'Highest rated'], ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'], ['name_asc', 'Name: A–Z'],
]
export type DiscoveryFilters = Required<Pick<TutorSearchParams, 'sort' | 'page'>> & Pick<TutorSearchParams, 'q' | 'skill' | 'minRate' | 'maxRate' | 'minRating'>

export function readDiscoveryFilters(params: URLSearchParams): DiscoveryFilters {
  const number = (key: string, max: number) => {
    const raw = params.get(key)
    if (!raw?.trim()) return undefined
    const value = Number(raw)
    return Number.isFinite(value) && value >= 0 && value <= max ? value : undefined
  }
  let minRate = number('minRate', 1000000), maxRate = number('maxRate', 1000000)
  if (minRate !== undefined && maxRate !== undefined && minRate > maxRate) [minRate, maxRate] = [maxRate, minRate]
  const sort = params.get('sort') ?? 'rating_desc'
  return {
    q: params.get('q')?.trim().slice(0, 120) || undefined,
    skill: params.get('skill')?.trim().slice(0, 120) || undefined,
    minRate, maxRate, minRating: number('minRating', 5),
    sort: TUTOR_SORT_OPTIONS.some(([value]) => value === sort) ? sort : 'rating_desc',
    page: 0,
  }
}

export function discoveryParams(filters: DiscoveryFilters): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === '' || (key === 'sort' && value === 'rating_desc') || (key === 'page' && value === 0)) continue
    params.set(key, String(value))
  }
  return params
}

export function tutorProfileUrl(id: string, from: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ from, ...extra })
  return `${id.startsWith('demo-teacher-') ? '/demo/tutors' : '/tutors'}/${id}?${params}`
}

export function discoveryReturn(value: string | null) {
  if (!value) return '/discover'
  try {
    const url = new URL(value, 'https://skillbook.invalid')
    return url.origin === 'https://skillbook.invalid' && ['/discover', '/demo/tutors'].includes(url.pathname)
      ? `${url.pathname}${url.search}` : '/discover'
  } catch { return '/discover' }
}

export const formatINR = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
