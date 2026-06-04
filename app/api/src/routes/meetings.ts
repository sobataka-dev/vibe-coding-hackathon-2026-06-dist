import { Router } from 'express'
import { prisma } from '../lib/db'

const router = Router()

// GET /api/meetings?q=<text>&tag=<tag>  (both optional; combined with AND)
//  - q   : full-text-ish search over title + body (#4)
//  - tag : filter by tag (#3)
router.get('/', async (req, res) => {
  try {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    if (rawQ.length > 200) {
      return res.status(400).json({ error: 'Query too long' })
    }
    const rawTag =
      typeof req.query.tag === 'string' && req.query.tag.trim() !== ''
        ? req.query.tag.trim()
        : undefined

    const and: any[] = []
    if (rawQ) {
      and.push({
        OR: [
          { title: { contains: rawQ, mode: 'insensitive' as const } },
          { body: { contains: rawQ, mode: 'insensitive' as const } },
        ],
      })
    }
    if (rawTag) {
      and.push({ tags: { has: rawTag } })
    }

    const meetings = await prisma.meeting.findMany({
      where: and.length ? { AND: and } : undefined,
      orderBy: { meetingDate: 'desc' },
    })
    res.json(meetings)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /api/meetings/tags — deduplicated, sorted tag list (must precede /:id)
router.get('/tags', async (_req, res) => {
  try {
    const rows = await prisma.meeting.findMany({ select: { tags: true } })
    const tagSet = new Set<string>()
    rows.forEach((r) => r.tags.forEach((t) => tagSet.add(t)))
    res.json(Array.from(tagSet).sort())
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const meeting = await prisma.meeting.findUnique({
      where: { id: req.params.id },
    })
    if (!meeting) return res.status(404).json({ error: 'Not found' })
    res.json(meeting)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.post('/', async (req, res) => {
  try {
    const { title, body, meetingDate, tags } = req.body
    const meeting = await prisma.meeting.create({
      data: {
        title,
        body,
        meetingDate: new Date(meetingDate),
        tags: Array.isArray(tags) ? tags : [],
      },
    })
    res.status(201).json(meeting)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.put('/:id', async (req, res) => {
  try {
    const { title, body, meetingDate, tags } = req.body
    // tags: [] clears all tags; omitting the key leaves them unchanged
    const meeting = await prisma.meeting.update({
      where: { id: req.params.id },
      data: {
        title,
        body,
        meetingDate: meetingDate ? new Date(meetingDate) : undefined,
        tags: Array.isArray(tags) ? tags : undefined,
      },
    })
    res.json(meeting)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    await prisma.meeting.delete({ where: { id: req.params.id } })
    res.status(204).end()
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
