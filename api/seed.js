const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Getrij database...\n');

  // ── 1. Super Admin ──────────────────────────────────────────
  const superAdminEmail = 'superadmin@getrij.com'; // Change this to YOUR email
  const superAdminPassword = await bcrypt.hash('Getrij@SuperAdmin2026!', 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      name: 'Super Admin',
      passwordHash: superAdminPassword,
      role: 'SUPER_ADMIN',
      isVerified: true,
    }
  });
  console.log(`✅ Super Admin: ${superAdmin.email}`);

  // ── 2. Demo Admin (client) ──────────────────────────────────
  const adminPassword = await bcrypt.hash('Admin@Getrij2026!', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@getrij.com' },
    update: {},
    create: {
      email: 'admin@getrij.com',
      name: 'Platform Admin',
      passwordHash: adminPassword,
      role: 'ADMIN',
      isVerified: true,
    }
  });
  console.log(`✅ Admin: ${admin.email}`);

  // ── 3. Education Levels ─────────────────────────────────────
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
  console.log('✅ Education levels seeded');

  // ── 4. Grades ───────────────────────────────────────────────
  const gradesData = [
    { name: 'PP1',    slug: 'pp1',    levelId: prePrimary.id },
    { name: 'PP2',    slug: 'pp2',    levelId: prePrimary.id },
    { name: 'Grade 7', slug: 'grade-7', levelId: jss.id },
    { name: 'Grade 8', slug: 'grade-8', levelId: jss.id },
    { name: 'Grade 9', slug: 'grade-9', levelId: jss.id },
    { name: 'Form 1', slug: 'form-1', levelId: secondary.id },
    { name: 'Form 2', slug: 'form-2', levelId: secondary.id },
    { name: 'Form 3', slug: 'form-3', levelId: secondary.id },
    { name: 'Form 4', slug: 'form-4', levelId: secondary.id },
  ];

  const grades = {};
  for (const g of gradesData) {
    const grade = await prisma.grade.upsert({
      where: { slug: g.slug },
      update: {},
      create: { name: g.name, slug: g.slug, educationLevelId: g.levelId }
    });
    grades[g.slug] = grade;
  }
  console.log('✅ Grades seeded');

  // ── 5. Subjects ─────────────────────────────────────────────
  const subjectsData = [
    { name: 'Mathematics',     slug: 'mathematics',     colorCode: '#10b981' },
    { name: 'English',         slug: 'english',         colorCode: '#3b82f6' },
    { name: 'Kiswahili',       slug: 'kiswahili',       colorCode: '#f59e0b' },
    { name: 'Science',         slug: 'science',         colorCode: '#8b5cf6' },
    { name: 'Social Studies',  slug: 'social-studies',  colorCode: '#ef4444' },
    { name: 'CRE',             slug: 'cre',             colorCode: '#6b7280' },
    { name: 'Physics',         slug: 'physics',         colorCode: '#0ea5e9' },
    { name: 'Chemistry',       slug: 'chemistry',       colorCode: '#f97316' },
    { name: 'Biology',         slug: 'biology',         colorCode: '#22c55e' },
    { name: 'History',         slug: 'history',         colorCode: '#a855f7' },
    { name: 'Geography',       slug: 'geography',       colorCode: '#14b8a6' },
    { name: 'Business Studies',slug: 'business-studies',colorCode: '#f43f5e' },
    { name: 'General',         slug: 'general',         colorCode: '#78716c' },
  ];

  const subjects = {};
  for (const s of subjectsData) {
    const subject = await prisma.subject.upsert({
      where: { slug: s.slug },
      update: {},
      create: s
    });
    subjects[s.slug] = subject;
  }
  console.log('✅ Subjects seeded');

  // ── 6. GradeSubjects (pivot) ─────────────────────────────────
  // Define which subjects exist for each grade
  const gradeSubjectMap = {
    'pp1':    ['general'],
    'pp2':    ['general'],
    'grade-7': ['mathematics','english','kiswahili','science','social-studies','cre'],
    'grade-8': ['mathematics','english','kiswahili','science','social-studies','cre'],
    'grade-9': ['mathematics','english','kiswahili','science','social-studies','cre'],
    'form-1': ['mathematics','english','kiswahili','physics','chemistry','biology','history','geography','business-studies','cre'],
    'form-2': ['mathematics','english','kiswahili','physics','chemistry','biology','history','geography','business-studies','cre'],
    'form-3': ['mathematics','english','kiswahili','physics','chemistry','biology','history','geography','business-studies','cre'],
    'form-4': ['mathematics','english','kiswahili','physics','chemistry','biology','history','geography','business-studies','cre'],
  };

  let gsCount = 0;
  for (const [gradeSlug, subjectSlugs] of Object.entries(gradeSubjectMap)) {
    const grade = grades[gradeSlug];
    for (const subjectSlug of subjectSlugs) {
      const subject = subjects[subjectSlug];
      await prisma.gradeSubject.upsert({
        where: { gradeId_subjectId: { gradeId: grade.id, subjectId: subject.id } },
        update: {},
        create: { gradeId: grade.id, subjectId: subject.id }
      });
      gsCount++;
    }
  }
  console.log(`✅ ${gsCount} GradeSubject pivot records seeded`);

  // ── 7. Pricing Plans ─────────────────────────────────────────
  const plans = [
    { name: 'Monthly Unlimited', planType: 'MONTHLY_SUB', priceKes: 299, priceUsd: 2.99, durationDays: 30 },
    { name: 'Per Subject Monthly', planType: 'PER_SUBJECT_SUB', priceKes: 99, priceUsd: 0.99, durationDays: 30 },
    { name: 'School Plan', planType: 'SCHOOL_PLAN', priceKes: 2999, priceUsd: 24.99, durationDays: 365 },
  ];

  for (const p of plans) {
    await prisma.pricingPlan.upsert({
      where: { id: p.name.toLowerCase().replace(/\s+/g, '-') },
      update: {},
      create: { id: p.name.toLowerCase().replace(/\s+/g, '-'), ...p }
    }).catch(async () => {
      // If upsert fails due to id mismatch, just create if not exists
      const existing = await prisma.pricingPlan.findFirst({ where: { name: p.name } });
      if (!existing) await prisma.pricingPlan.create({ data: p });
    });
  }
  console.log('✅ Pricing plans seeded');

  // ── 8. Academy Tier Pricing Plans ───────────────────────────
  const academyPlans = [
    {
      name: 'Academy Free',
      planType: 'MONTHLY_SUB',
      priceKes: 0,
      priceUsd: 0,
      academyTier: 'FREE',
      isActive: true,
      durationDays: null,
    },
    {
      name: 'Academy Basic',
      planType: 'MONTHLY_SUB',
      priceKes: 299,
      priceUsd: 2.99,
      academyTier: 'BASIC',
      isActive: true,
      durationDays: 30,
    },
    {
      name: 'Academy Teacher',
      planType: 'MONTHLY_SUB',
      priceKes: 499,
      priceUsd: 4.99,
      academyTier: 'TEACHER',
      isActive: true,
      durationDays: 30,
    },
    {
      name: 'Academy Premium',
      planType: 'MONTHLY_SUB',
      priceKes: 999,
      priceUsd: 9.99,
      academyTier: 'PREMIUM',
      isActive: true,
      durationDays: 30,
    },
  ];

  for (const p of academyPlans) {
    const existing = await prisma.pricingPlan.findFirst({ where: { name: p.name } });
    if (!existing) {
      await prisma.pricingPlan.create({ data: p });
    }
  }
  console.log('✅ Academy tier pricing plans seeded (Free, Basic, Teacher, Premium)');

  // ── 9. English Curriculum Strands for Grades 7, 8, and 9 ────
  const englishStrandNames = [
    'Grammar',
    'Reading - Intensive',
    'Reading - Extensive',
    'Writing',
    'Listening and Speaking',
    'Vocabulary',
    'Literature - Poetry',
    'Literature - Oral Literature',
    'Literature - Short Stories',
    'Literature - Analysis',
  ];

  const englishGradeSlugs = ['grade-7', 'grade-8', 'grade-9'];
  let strandCount = 0;

  for (const gradeSlug of englishGradeSlugs) {
    const grade = grades[gradeSlug];
    const subject = subjects['english'];

    const gradeSubject = await prisma.gradeSubject.findUnique({
      where: { gradeId_subjectId: { gradeId: grade.id, subjectId: subject.id } },
    });

    if (!gradeSubject) {
      console.warn(`⚠️  GradeSubject not found for ${gradeSlug}+english — skipping strands`);
      continue;
    }

    for (const strandName of englishStrandNames) {
      await prisma.curriculumStrand.upsert({
        where: {
          gradeSubjectId_name: {
            gradeSubjectId: gradeSubject.id,
            name: strandName,
          },
        },
        update: {},
        create: {
          name: strandName,
          gradeSubjectId: gradeSubject.id,
          isActive: true,
        },
      });
      strandCount++;
    }
  }
  console.log(`✅ ${strandCount} English curriculum strands seeded (Grades 7, 8, 9)`);

  console.log('\n🎉 Database seeded successfully!\n');
  console.log('─────────────────────────────────────');
  console.log('Super Admin Login:');
  console.log(`  Email:    ${superAdminEmail}`);
  console.log('  Password: Getrij@SuperAdmin2026!');
  console.log('\nAdmin Login:');
  console.log('  Email:    admin@getrij.com');
  console.log('  Password: Admin@Getrij2026!');
  console.log('\nAcademy Plans: Free (KES 0), Basic (KES 299), Teacher (KES 499), Premium (KES 999)');
  console.log('Curriculum Strands: 10 English strands × 3 grades (7, 8, 9) = 30 records');
  console.log('─────────────────────────────────────\n');
}

main()
  .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
