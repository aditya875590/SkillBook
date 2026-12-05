import api from './api'
import type { PageData } from '../types'

export interface TeacherApplication {
  id: string
  userId: string
  name: string
  email: string
  bio: string
  subjects: string
  experienceYears: number
  hourlyRate: number
  qualifications: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  reviewNote?: string
}
export type TeacherSubmission = Pick<TeacherApplication, 'bio' | 'subjects' | 'experienceYears' | 'hourlyRate' | 'qualifications'>
export async function myTeacherApplication(): Promise<TeacherApplication | null> {
  return (await api.get('/teacher-applications/me')).data.data
}
export async function submitTeacherApplication(form: TeacherSubmission): Promise<TeacherApplication> {
  return (await api.post('/teacher-applications', form)).data.data
}
export async function teacherApplications(status: string, page: number): Promise<PageData<TeacherApplication>> {
  return (await api.get('/admin/teacher-applications', { params: { status, page } })).data.data
}
export async function reviewTeacherApplication(id: string, approve: boolean, note: string) {
  return (await api.post(`/admin/teacher-applications/${id}/review`, { approve, note })).data.data
}
