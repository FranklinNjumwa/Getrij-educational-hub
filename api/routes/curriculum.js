const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/curriculum/strands ─────────────────────────────
// Public. Optional ?gradeSubjectId filter. Includes subStrands.
router.get('/strands', async (req, res) => {
  try {
    const { gradeSubjectId } = req.query;

    const where = { isActive: true };
    if (gradeSubjectId) where.gradeSubjectId = gradeSubjectId;

    const strands = await prisma.curriculumStrand.findMany({
      where,
      include: {
        subStrands: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({ strands });
  } catch (error) {
    console.error('Get strands error:', error);
    res.status(500).json({ message: 'Failed to fetch strands.' });
  }
});

// ─── GET /api/curriculum/sub-strands ─────────────────────────
// Public. Required ?strandId query param.
router.get('/sub-strands', async (req, res) => {
  try {
    const { strandId } = req.query;

    if (!strandId) {
      return res.status(400).json({ message: 'strandId query parameter is required.' });
    }

    const subStrands = await prisma.curriculumSubStrand.findMany({
      where: { strandId, isActive: true },
      orderBy: { name: 'asc' },
    });

    res.json({ subStrands });
  } catch (error) {
    console.error('Get sub-strands error:', error);
    res.status(500).json({ message: 'Failed to fetch sub-strands.' });
  }
});

// ─── POST /api/curriculum/strands ────────────────────────────
// Admin only. Creates a new curriculum strand.
router.post('/strands', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, gradeSubjectId } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
      return res.status(400).json({ message: 'name must be between 1 and 100 characters.' });
    }

    if (!gradeSubjectId) {
      return res.status(400).json({ message: 'gradeSubjectId is required.' });
    }

    const strand = await prisma.curriculumStrand.create({
      data: {
        name: name.trim(),
        gradeSubjectId,
      },
      include: {
        subStrands: true,
      },
    });

    res.status(201).json({ strand });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({
        message: 'A strand with this name already exists for the selected grade/subject.',
        code: 'DUPLICATE_STRAND',
      });
    }
    console.error('Create strand error:', error);
    res.status(500).json({ message: 'Failed to create strand.' });
  }
});

// ─── POST /api/curriculum/sub-strands ────────────────────────
// Admin only. Creates a new curriculum sub-strand.
router.post('/sub-strands', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, strandId, learningOutcome } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 150) {
      return res.status(400).json({ message: 'name must be between 1 and 150 characters.' });
    }

    if (!strandId) {
      return res.status(400).json({ message: 'strandId is required.' });
    }

    const subStrand = await prisma.curriculumSubStrand.create({
      data: {
        name: name.trim(),
        strandId,
        learningOutcome: learningOutcome || null,
      },
    });

    res.status(201).json({ subStrand });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({
        message: 'A sub-strand with this name already exists for the selected strand.',
        code: 'DUPLICATE_SUB_STRAND',
      });
    }
    console.error('Create sub-strand error:', error);
    res.status(500).json({ message: 'Failed to create sub-strand.' });
  }
});

// ─── PUT /api/curriculum/strands/:id ─────────────────────────
// Admin only. Updates name and/or isActive on a strand.
router.put('/strands/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, isActive } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
        return res.status(400).json({ message: 'name must be between 1 and 100 characters.' });
      }
    }

    const data = {};
    if (name !== undefined) data.name = name.trim();
    if (isActive !== undefined) data.isActive = isActive;

    const strand = await prisma.curriculumStrand.update({
      where: { id: req.params.id },
      data,
      include: {
        subStrands: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
    });

    res.json({ strand });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Strand not found.' });
    }
    console.error('Update strand error:', error);
    res.status(500).json({ message: 'Failed to update strand.' });
  }
});

// ─── PUT /api/curriculum/sub-strands/:id ─────────────────────
// Admin only. Updates name, learningOutcome and/or isActive on a sub-strand.
router.put('/sub-strands/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, learningOutcome, isActive } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 150) {
        return res.status(400).json({ message: 'name must be between 1 and 150 characters.' });
      }
    }

    const data = {};
    if (name !== undefined) data.name = name.trim();
    if (learningOutcome !== undefined) data.learningOutcome = learningOutcome;
    if (isActive !== undefined) data.isActive = isActive;

    const subStrand = await prisma.curriculumSubStrand.update({
      where: { id: req.params.id },
      data,
    });

    res.json({ subStrand });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Sub-strand not found.' });
    }
    console.error('Update sub-strand error:', error);
    res.status(500).json({ message: 'Failed to update sub-strand.' });
  }
});

module.exports = router;
