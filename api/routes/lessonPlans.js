const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate } = require('../middleware/auth');
const { requireTier } = require('../middleware/tier');

const router = express.Router();

// All lesson plan routes require Premium tier
router.use(authenticate, requireTier('PREMIUM'));

function validateInput(topic, durationMins) {
  if (!topic || typeof topic !== 'string' || topic.trim().length < 1 || topic.trim().length > 150) {
    return { field: 'topic', message: 'topic must be between 1 and 150 characters.' };
  }
  const dur = parseInt(durationMins);
  if (!Number.isInteger(dur) || dur < 20 || dur > 120) {
    return { field: 'durationMins', message: 'durationMins must be an integer between 20 and 120.' };
  }
  return null;
}

// ─── GET /api/lesson-plans ────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const plans = await prisma.lessonPlan.findMany({
      where: { teacherId: req.user.id },
      orderBy: { lastModifiedAt: 'desc' },
    });
    res.json({ plans });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch lesson plans.' });
  }
});

// ─── GET /api/lesson-plans/:id ────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const plan = await prisma.lessonPlan.findUnique({ where: { id: req.params.id } });
    if (!plan) return res.status(404).json({ message: 'Lesson plan not found.' });
    if (plan.teacherId !== req.user.id && !['ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    res.json({ plan });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch lesson plan.' });
  }
});

// ─── POST /api/lesson-plans ───────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { grade, subject, topic, durationMins, content } = req.body;

    if (!grade || !subject) {
      return res.status(400).json({ message: 'grade and subject are required.' });
    }
    const err = validateInput(topic, durationMins);
    if (err) return res.status(400).json({ message: err.message, field: err.field, code: 'VALIDATION_ERROR' });

    const requiredKeys = ['learningOutcomes', 'introduction', 'mainActivities', 'resources', 'differentiation', 'assessment', 'reflection'];
    if (!content || requiredKeys.some(k => !(k in content))) {
      return res.status(400).json({ message: 'content must include: ' + requiredKeys.join(', ') });
    }

    const plan = await prisma.lessonPlan.create({
      data: {
        teacherId: req.user.id,
        grade,
        subject,
        topic: topic.trim(),
        durationMins: parseInt(durationMins),
        content,
      },
    });
    res.status(201).json({ plan });
  } catch (error) {
    console.error('Create lesson plan error:', error);
    res.status(500).json({ message: 'Failed to create lesson plan.' });
  }
});

// ─── PUT /api/lesson-plans/:id ────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const existing = await prisma.lessonPlan.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Lesson plan not found.' });
    if (existing.teacherId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });

    const { grade, subject, topic, durationMins, content } = req.body;
    const data = {};
    if (grade !== undefined) data.grade = grade;
    if (subject !== undefined) data.subject = subject;
    if (topic !== undefined) {
      const err = validateInput(topic, durationMins ?? existing.durationMins);
      if (err && err.field === 'topic') return res.status(400).json({ message: err.message, field: err.field });
      data.topic = topic.trim();
    }
    if (durationMins !== undefined) {
      const err = validateInput(topic ?? existing.topic, durationMins);
      if (err && err.field === 'durationMins') return res.status(400).json({ message: err.message, field: err.field });
      data.durationMins = parseInt(durationMins);
    }
    if (content !== undefined) data.content = content;

    const plan = await prisma.lessonPlan.update({ where: { id: req.params.id }, data });
    res.json({ plan });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update lesson plan.' });
  }
});

// ─── DELETE /api/lesson-plans/:id ────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const existing = await prisma.lessonPlan.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Lesson plan not found.' });
    if (existing.teacherId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    await prisma.lessonPlan.delete({ where: { id: req.params.id } });
    res.json({ message: 'Lesson plan deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete lesson plan.' });
  }
});

module.exports = router;
