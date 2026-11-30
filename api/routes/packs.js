const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const PACK_INCLUDE = {
  gradeSubject: {
    include: {
      grade: { include: { educationLevel: true } },
      subject: true,
    },
  },
  _count: { select: { items: true } },
};

// ─── GET /api/packs ───────────────────────────────────────────
router.get('/', authenticate, async (req, res) => {
  try {
    const { packType, gradeSubjectId, term } = req.query;
    const where = { isActive: true };
    if (packType) where.packType = packType;
    if (gradeSubjectId) where.gradeSubjectId = gradeSubjectId;
    if (term) where.term = parseInt(term);

    const packs = await prisma.resourcePack.findMany({
      where,
      include: PACK_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ packs });
  } catch (error) {
    console.error('Get packs error:', error);
    res.status(500).json({ message: 'Failed to fetch packs.' });
  }
});

// ─── GET /api/packs/:id ───────────────────────────────────────
router.get('/:id', authenticate, async (req, res) => {
  try {
    const pack = await prisma.resourcePack.findUnique({
      where: { id: req.params.id },
      include: {
        ...PACK_INCLUDE,
        items: {
          include: {
            resource: {
              include: {
                gradeSubject: { include: { grade: true, subject: true } },
                strand: true,
                subStrand: true,
              },
            },
          },
        },
      },
    });
    if (!pack) return res.status(404).json({ message: 'Pack not found.' });
    res.json({ pack });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch pack.' });
  }
});

// ─── POST /api/packs ──────────────────────────────────────────
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { title, packType, gradeSubjectId, term, minTier, resourceItems } = req.body;

    if (!title || !packType || !gradeSubjectId || !term) {
      return res.status(400).json({ message: 'title, packType, gradeSubjectId and term are required.' });
    }
    if (![1, 2, 3].includes(parseInt(term))) {
      return res.status(400).json({ message: 'term must be 1, 2, or 3.' });
    }
    if (!['REVISION_PACK', 'TEACHER_PACK'].includes(packType)) {
      return res.status(400).json({ message: 'packType must be REVISION_PACK or TEACHER_PACK.' });
    }
    if (resourceItems && resourceItems.length > 50) {
      return res.status(400).json({ message: 'A pack cannot contain more than 50 resources.' });
    }

    const pack = await prisma.resourcePack.create({
      data: {
        title,
        packType,
        gradeSubjectId,
        term: parseInt(term),
        minTier: minTier || 'BASIC',
        createdById: req.user.id,
        items: resourceItems
          ? {
              create: resourceItems.map(item => ({
                resourceId: item.resourceId,
                componentType: item.componentType,
              })),
            }
          : undefined,
      },
      include: { ...PACK_INCLUDE, items: true },
    });

    res.status(201).json({ pack });
  } catch (error) {
    console.error('Create pack error:', error);
    res.status(500).json({ message: 'Failed to create pack.' });
  }
});

// ─── PUT /api/packs/:id ───────────────────────────────────────
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { title, term, minTier, isActive } = req.body;
    const data = {};
    if (title !== undefined) data.title = title;
    if (term !== undefined) {
      if (![1, 2, 3].includes(parseInt(term))) {
        return res.status(400).json({ message: 'term must be 1, 2, or 3.' });
      }
      data.term = parseInt(term);
    }
    if (minTier !== undefined) data.minTier = minTier;
    if (isActive !== undefined) data.isActive = isActive;

    const pack = await prisma.resourcePack.update({
      where: { id: req.params.id },
      data,
      include: PACK_INCLUDE,
    });
    res.json({ pack });
  } catch (error) {
    if (error.code === 'P2025') return res.status(404).json({ message: 'Pack not found.' });
    res.status(500).json({ message: 'Failed to update pack.' });
  }
});

// ─── POST /api/packs/:id/items ────────────────────────────────
router.post('/:id/items', authenticate, requireAdmin, async (req, res) => {
  try {
    const { resourceId, componentType } = req.body;
    if (!resourceId || !componentType) {
      return res.status(400).json({ message: 'resourceId and componentType are required.' });
    }
    const count = await prisma.resourcePackItem.count({ where: { packId: req.params.id } });
    if (count >= 50) {
      return res.status(400).json({ message: 'Pack already has the maximum of 50 items.' });
    }
    const item = await prisma.resourcePackItem.create({
      data: { packId: req.params.id, resourceId, componentType },
      include: { resource: true },
    });
    res.status(201).json({ item });
  } catch (error) {
    if (error.code === 'P2002') return res.status(400).json({ message: 'This resource is already in the pack.' });
    res.status(500).json({ message: 'Failed to add item.' });
  }
});

// ─── DELETE /api/packs/:id/items/:itemId ─────────────────────
router.delete('/:id/items/:itemId', authenticate, requireAdmin, async (req, res) => {
  try {
    await prisma.resourcePackItem.delete({ where: { id: req.params.itemId } });
    res.json({ message: 'Item removed from pack.' });
  } catch (error) {
    if (error.code === 'P2025') return res.status(404).json({ message: 'Item not found.' });
    res.status(500).json({ message: 'Failed to remove item.' });
  }
});

module.exports = router;
