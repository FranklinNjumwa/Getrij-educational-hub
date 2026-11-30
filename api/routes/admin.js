const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, requireAdmin } = require('../middleware/auth');
 
const router = express.Router();
const prisma = require('../lib/prisma');
 
// All admin routes require authentication + admin role
router.use(authenticate, requireAdmin);
 
// ─── Dashboard Stats ──────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [
      totalUsers, totalResources, totalOrders,
      completedOrders, activeSubscriptions,
      recentUsers, recentOrders
    ] = await Promise.all([
      prisma.user.count(),
      prisma.resource.count({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.order.count({ where: { paymentStatus: 'COMPLETED' } }),
      prisma.subscription.count({ where: { status: 'ACTIVE' } }),
      prisma.user.findMany({
        take: 5, orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, role: true, createdAt: true }
      }),
      prisma.order.findMany({
        take: 10, orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { name: true, email: true } },
          resource: { select: { title: true } },
          plan: { select: { name: true } }
        }
      })
    ]);
 
    // Calculate total revenue
    const revenue = await prisma.order.aggregate({
      where: { paymentStatus: 'COMPLETED' },
      _sum: { amount: true }
    });
 
    res.json({
      stats: {
        totalUsers,
        totalResources,
        totalOrders,
        completedOrders,
        activeSubscriptions,
        totalRevenue: revenue._sum.amount || 0,
      },
      recentUsers,
      recentOrders,
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Failed to fetch stats.' });
  }
});
 
// ─── Get All Users ────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const where = {};
    if (role) where.role = role;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where, skip, take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, name: true, email: true,
          phone: true, role: true, isVerified: true, createdAt: true,
          _count: { select: { orders: true, downloads: true } }
        }
      }),
      prisma.user.count({ where })
    ]);
    res.json({ users, total, page: parseInt(page) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch users.' });
  }
});
 
// ─── Update User Role ─────────────────────────────────────────
router.put('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, name: true, email: true, role: true }
    });
    res.json({ message: 'User role updated.', user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user.' });
  }
});
 
// ─── Get All Resources (Admin view) ───────────────────────────
router.get('/resources', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [resources, total] = await Promise.all([
      prisma.resource.findMany({
        skip, take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          gradeSubject: {
            include: {
              grade: { include: { educationLevel: true } },
              subject: true
            }
          }
        }
      }),
      prisma.resource.count()
    ]);
    res.json({ resources, total, page: parseInt(page) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch resources.' });
  }
});
 
// ─── Get All Orders ───────────────────────────────────────────
router.get('/orders', async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const where = status ? { paymentStatus: status } : {};
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where, skip, take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { name: true, email: true, phone: true } },
          resource: { select: { title: true } },
          plan: { select: { name: true } }
        }
      }),
      prisma.order.count({ where })
    ]);
    res.json({ orders, total, page: parseInt(page) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders.' });
  }
});
 
// ─── Seed Education Levels, Grades, Subjects ─────────────────
router.post('/seed', async (req, res) => {
  try {
    // Education Levels
    const prePrimary = await prisma.educationLevel.upsert({
      where: { slug: 'pre-primary' },
      update: {},
      create: { name: 'Pre-Primary', slug: 'pre-primary' }
    });
    const jss = await prisma.educationLevel.upsert({
      where: { slug: 'jss' },
      update: {},
      create: { name: 'Junior Secondary', slug: 'jss' }
    });
    const secondary = await prisma.educationLevel.upsert({
      where: { slug: 'secondary' },
      update: {},
      create: { name: 'Secondary', slug: 'secondary' }
    });
 
    // Grades
    const grades = [
      { name: 'PP1', slug: 'pp1', levelId: prePrimary.id },
      { name: 'PP2', slug: 'pp2', levelId: prePrimary.id },
      { name: 'Grade 7', slug: 'grade-7', levelId: jss.id },
      { name: 'Grade 8', slug: 'grade-8', levelId: jss.id },
      { name: 'Grade 9', slug: 'grade-9', levelId: jss.id },
      { name: 'Form 1', slug: 'form-1', levelId: secondary.id },
      { name: 'Form 2', slug: 'form-2', levelId: secondary.id },
      { name: 'Form 3', slug: 'form-3', levelId: secondary.id },
      { name: 'Form 4', slug: 'form-4', levelId: secondary.id },
    ];
 
    for (const g of grades) {
      await prisma.grade.upsert({
        where: { id: g.slug },
        update: {},
        create: { id: g.slug, name: g.name, slug: g.slug, educationLevelId: g.levelId }
      });
    }
 
    // Subjects
    const subjects = [
      { name: 'Mathematics', slug: 'mathematics', colorCode: '#3B82F6' },
      { name: 'English', slug: 'english', colorCode: '#10B981' },
      { name: 'Kiswahili', slug: 'kiswahili', colorCode: '#F59E0B' },
      { name: 'Science', slug: 'science', colorCode: '#8B5CF6' },
      { name: 'Social Studies', slug: 'social-studies', colorCode: '#EF4444' },
      { name: 'CRE', slug: 'cre', colorCode: '#6B7280' },
      { name: 'Physics', slug: 'physics', colorCode: '#0EA5E9' },
      { name: 'Chemistry', slug: 'chemistry', colorCode: '#F97316' },
      { name: 'Biology', slug: 'biology', colorCode: '#22C55E' },
      { name: 'History', slug: 'history', colorCode: '#A855F7' },
      { name: 'Geography', slug: 'geography', colorCode: '#14B8A6' },
      { name: 'Business Studies', slug: 'business-studies', colorCode: '#F43F5E' },
    ];
 
    for (const s of subjects) {
      await prisma.subject.upsert({
        where: { slug: s.slug },
        update: {},
        create: s
      });
    }
 
    res.json({ message: 'Database seeded successfully! All levels, grades and subjects created.' });
  } catch (error) {
    console.error('Seed error:', error);
    res.status(500).json({ message: 'Seeding failed.', error: error.message });
  }
});
 
module.exports = router;
 