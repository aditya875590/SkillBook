import api from './api'
import { searchDemoTutors } from './demoTutors'
import type {
  ApiResponse,
  PageData,
  Skill,
  TutorProfile,
  TutorProfilePayload,
  TutorSearchParams,
  TutorSummary,
} from '../types'

export async function searchTutors(
  params: TutorSearchParams = {},
  signal?: AbortSignal,
): Promise<PageData<TutorSummary>> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  }

  const { data } = await api.get<ApiResponse<PageData<TutorSummary>>>(
    `/tutors${query.toString() ? `?${query.toString()}` : ''}`,
    { signal, timeout: 15000 },
  )
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Failed to load tutors')
  }
  return data.data
}

// The API remains paginated; discovery presents its results as one continuous list.
export async function searchTutorCatalog(params: TutorSearchParams, signal: AbortSignal) {
  const rows: TutorSummary[] = []
  let liveUnavailable = false
  try {
    const first = await searchTutors({ ...params, page: 0, size: 100 }, signal)
    rows.push(...first.content)
    for (let page = 1; page < first.totalPages; page++) {
      const next = await searchTutors({ ...params, page, size: 100 }, signal)
      rows.push(...next.content)
    }
  } catch (error) {
    if (signal.aborted) throw error
    liveUnavailable = true
  }
  const unique = new Map([...rows, ...searchDemoTutors(params)].map(tutor => [tutor.userId, tutor]))
  const tutors = [...unique.values()].sort((a, b) =>
    params.sort === 'price_asc' ? a.hourlyRate - b.hourlyRate
      : params.sort === 'price_desc' ? b.hourlyRate - a.hourlyRate
      : params.sort === 'name_asc' ? a.name.localeCompare(b.name) : b.rating - a.rating)
  return { tutors, liveUnavailable }
}

export async function fetchSkills(): Promise<Skill[]> {
  const { data } = await api.get<ApiResponse<Skill[]>>('/skills')
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Failed to load skills')
  }
  return data.data
}

export async function upsertProfile(payload: TutorProfilePayload) {
  const { data } = await api.put<ApiResponse<TutorProfile>>(
    '/tutors/profile',
    payload,
  )
  if (!data.success) {
    throw new Error(data.error ?? 'Failed to save profile')
  }
}

export async function replaceSkills(skillNames: string[]) {
  const { data } = await api.put<ApiResponse<Skill[]>>('/tutors/profile/skills', {
    skills: skillNames,
  })
  if (!data.success) {
    throw new Error(data.error ?? 'Failed to save skills')
  }
}

export async function fetchOwnProfile(): Promise<TutorProfile | null> {
  const { data } = await api.get<ApiResponse<TutorProfile>>('/tutors/profile')
  if (!data.success) {
    throw new Error(data.error ?? 'Failed to load profile')
  }
  return data.data ?? null
}

export async function fetchTutorProfile(userId: string): Promise<TutorProfile> {
  const { data } = await api.get<ApiResponse<TutorProfile>>(`/tutors/${userId}`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Failed to load tutor profile')
  }
  return data.data
}
