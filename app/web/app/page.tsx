'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { fetchMeetings, fetchTags, formatDate } from '@/lib/api'
import type { Meeting } from '@/lib/types'

function MeetingList() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTag = searchParams.get('tag') ?? ''

  const [meetings, setMeetings] = useState<Meeting[] | null>(null)
  const [allTags, setAllTags] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  // #3 sidebar: fetch the lightweight tag list once
  useEffect(() => {
    fetchTags()
      .then(setAllTags)
      .catch(() => {}) // non-fatal — sidebar simply shows nothing
  }, [])

  // #4 search + #3 tag filter: debounce + abort stale requests; re-fetch on query/tag change
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (abortRef.current) abortRef.current.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setError(null)
      setMeetings(null)
      fetchMeetings({ q: query, tag: activeTag || undefined, signal: controller.signal })
        .then(setMeetings)
        .catch((e) => {
          if (e.name !== 'AbortError') setError(e.message)
        })
    }, 150)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (abortRef.current) abortRef.current.abort()
    }
  }, [query, activeTag])

  return (
    <div className="flex flex-col sm:flex-row gap-6">
      {/* #3 Tag filter sidebar */}
      <aside className="w-full sm:w-40 sm:shrink-0">
        <div className="bg-white rounded shadow p-3 space-y-1">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Tags</p>
          <button
            onClick={() => router.push('/')}
            className={`block w-full text-left px-2 py-1 rounded text-sm ${
              !activeTag ? 'bg-blue-100 text-blue-700 font-medium' : 'hover:bg-gray-100'
            }`}
          >
            All notes
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => router.push(`/?tag=${encodeURIComponent(tag)}`)}
              className={`block w-full text-left px-2 py-1 rounded text-sm truncate ${
                activeTag === tag ? 'bg-blue-100 text-blue-700 font-medium' : 'hover:bg-gray-100'
              }`}
            >
              {tag}
            </button>
          ))}
          {allTags.length === 0 && (
            <p className="text-xs text-gray-400">No tags yet</p>
          )}
        </div>
      </aside>

      {/* Search + meeting list */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* #4 search box */}
        <input
          type="search"
          placeholder="Search title or notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        {error && <div className="text-red-600">Error: {error}</div>}

        {meetings === null ? (
          <div>Loading...</div>
        ) : meetings.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            {query
              ? `No meetings found for "${query}".`
              : activeTag
                ? `No notes tagged "${activeTag}".`
                : 'No meetings yet. Create one to get started.'}
          </div>
        ) : (
          <div className="bg-white rounded shadow divide-y">
            {meetings.map((m) => (
              <Link
                key={m.id}
                href={`/meetings/${m.id}`}
                className="flex items-start justify-between px-4 py-3 hover:bg-gray-50"
              >
                <div className="min-w-0">
                  {/* #6 truncate keeps long titles on one line */}
                  <span className="font-medium block truncate">{m.title}</span>
                  {m.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {m.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-block bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {/* #6 flex-shrink-0 keeps the date column fully visible */}
                <span className="text-sm text-gray-500 ml-4 flex-shrink-0">
                  {formatDate(m.meetingDate)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function HomePage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MeetingList />
    </Suspense>
  )
}
