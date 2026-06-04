import type { Meeting } from './types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

export async function fetchMeetings(params?: {
  q?: string
  tag?: string
  signal?: AbortSignal
}): Promise<Meeting[]> {
  const url = new URL(`${API_URL}/api/meetings`)
  if (params?.q && params.q.trim()) url.searchParams.set('q', params.q.trim())
  if (params?.tag && params.tag.trim()) url.searchParams.set('tag', params.tag.trim())
  const res = await fetch(url.toString(), {
    cache: 'no-store',
    signal: params?.signal,
  })
  if (!res.ok) throw new Error('Failed to fetch meetings')
  return res.json()
}

export async function fetchTags(): Promise<string[]> {
  const res = await fetch(`${API_URL}/api/meetings/tags`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Failed to fetch tags')
  return res.json()
}

export async function fetchMeeting(id: string): Promise<Meeting> {
  const res = await fetch(`${API_URL}/api/meetings/${id}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Failed to fetch meeting')
  return res.json()
}

export async function createMeeting(data: {
  title: string
  body: string
  meetingDate: string
  tags: string[]
}): Promise<Meeting> {
  const res = await fetch(`${API_URL}/api/meetings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error('Failed to create meeting')
  return res.json()
}

export async function updateMeeting(
  id: string,
  data: { title: string; body: string; meetingDate: string; tags: string[] }
): Promise<Meeting> {
  const res = await fetch(`${API_URL}/api/meetings/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error('Failed to update meeting')
  return res.json()
}

export async function deleteMeeting(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/meetings/${id}`, {
    method: 'DELETE',
  })
  if (!res.ok) throw new Error('Failed to delete meeting')
}

// #1 fix: format using the browser's local timezone (getFullYear/Month/Date),
// not toISOString() which is UTC and shifts early-morning JST meetings to the previous day.
export function formatDate(isoString: string): string {
  const d = new Date(isoString)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Local-timezone "YYYY-MM-DD" for <input type="date"> defaults — same UTC-bias fix as formatDate.
export function toDateInputValue(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
