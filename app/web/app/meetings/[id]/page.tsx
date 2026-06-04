'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { fetchMeeting, deleteMeeting, formatDate } from '@/lib/api'
import type { Meeting } from '@/lib/types'

export default function MeetingDetailPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    fetchMeeting(id)
      .then(setMeeting)
      .catch((e) => setError(e.message))
  }, [id])

  // #2: open the confirmation panel instead of deleting immediately
  function handleDelete() {
    setDeleteError(null)
    setConfirmingDelete(true)
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteMeeting(id)
      router.push('/')
    } catch (e: any) {
      setDeleteError(e.message ?? 'Delete failed, please try again.')
      setDeleting(false)
    }
  }

  // #5: export the note as a Markdown file (client-side blob download)
  function handleExportMd() {
    if (!meeting) return
    const date = formatDate(meeting.meetingDate)
    const safeTitle = meeting.title.replace(/[\/\\?%*:|"<>]/g, '-')
    const tagLine = meeting.tags.length ? `tags: [${meeting.tags.join(', ')}]\n` : ''
    const content = `---\ntitle: "${meeting.title.replace(/"/g, '\\"')}"\ndate: ${date}\n${tagLine}---\n\n# ${meeting.title}\n\n${meeting.body}`
    const blob = new Blob([content], { type: 'text/markdown; charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${date}-${safeTitle}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 100)
  }

  if (error) return <div className="text-red-600">Error: {error}</div>
  if (!meeting) return <div>Loading...</div>

  return (
    <div className="bg-white rounded shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">{meeting.title}</h1>
        {confirmingDelete ? (
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-700">Delete this note?</span>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? 'Deleting…' : 'Confirm Delete'}
              </button>
              <button
                onClick={() => {
                  setConfirmingDelete(false)
                  setDeleteError(null)
                }}
                disabled={deleting}
                className="px-3 py-1.5 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
            {deleteError && (
              <span className="text-xs text-red-600">{deleteError}</span>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <Link
              href={`/meetings/${id}/edit`}
              className="px-3 py-1.5 border rounded hover:bg-gray-50"
            >
              Edit
            </Link>
            <button
              onClick={handleExportMd}
              className="px-3 py-1.5 border rounded hover:bg-gray-50"
            >
              Export MD
            </button>
            <button
              onClick={handleDelete}
              className="px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        )}
      </div>
      <div className="text-sm text-gray-500 mb-4">
        {formatDate(meeting.meetingDate)}
      </div>
      {/* #3 tag pills */}
      {meeting.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {meeting.tags.map((tag) => (
            <span
              key={tag}
              className="inline-block bg-blue-50 text-blue-700 text-sm px-3 py-1 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
      <div className="whitespace-pre-wrap">{meeting.body}</div>
    </div>
  )
}
