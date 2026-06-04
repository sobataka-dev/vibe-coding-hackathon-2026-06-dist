'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createMeeting, toDateInputValue } from '@/lib/api'

export default function NewMeetingPage() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  // #1: default to today's LOCAL date (not UTC) so JST users before 09:00 don't see yesterday
  const [meetingDate, setMeetingDate] = useState(toDateInputValue(new Date()))
  const [tagsInput, setTagsInput] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await createMeeting({
        title,
        body,
        meetingDate: new Date(meetingDate).toISOString(),
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
      })
      router.push('/')
    } catch (err) {
      alert('Error creating meeting')
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded shadow p-6 space-y-4"
    >
      <h1 className="text-2xl font-semibold">New Meeting</h1>
      <div>
        <label className="block text-sm font-medium mb-1">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border rounded px-3 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Date</label>
        <input
          type="date"
          value={meetingDate}
          onChange={(e) => setMeetingDate(e.target.value)}
          className="border rounded px-3 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Notes</label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={10}
          className="w-full border rounded px-3 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Tags</label>
        <input
          type="text"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="e.g. acme-corp, product (comma-separated)"
          className="w-full border rounded px-3 py-2 text-sm"
        />
        <p className="text-xs text-gray-400 mt-1">Separate multiple tags with commas</p>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting ? 'Creating...' : 'Create'}
      </button>
    </form>
  )
}
