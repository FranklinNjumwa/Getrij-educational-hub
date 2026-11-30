# Implementation Plan: Getrij Academy

## Overview

Implements Stage 2 of the Getrij Academy platform: tiered subscriptions, three role-specific hubs (Student, Teacher, Parent), curriculum mapping, AI Lesson Planner, and JSS English Mastery Programme — all built additively on the existing Node.js/Prisma/Next.js stack.

---

## Tasks

- [x] 1. Schema & Migration
  - [x] 1.1 Extend `api/prisma/schema.prisma` with Academy enums and new models
    - Add `AcademyTier` enum (`FREE`, `BASIC`, `TEACHER`, `PREMIUM`)
    - Add `PackType` enum (`REVISION_PACK`, `TEACHER_PACK`) and `PackComponentType` enum
    - Add `academyTier AcademyTier @default(FREE)` and `academyTierExpiresAt DateTime?` fields to existing `User` model
    - Add `lessonPlans`, `parentLinks`, `studentLinks` relations to `User` model
    - Add optional `strandId`, `subStrandId` fields and relations to existing `Resource` model
    - Add optional `strandId` field and relation to existing `Quiz` model
    - Add `academyTier AcademyTier?` field to existing `PricingPlan` model
    - Add `createdById` / `createdBy` relation to future `ResourcePack` creator on `User` model
    - Add new models: `CurriculumStrand`, `CurriculumSubStrand`, `ResourcePack`, `ResourcePackItem`, `LessonPlan`, `ParentStudentLink`
    - Add Stage 3 placeholder models: `MyCourse`, `MyTest`, `MyResult`, `MyProgress`
    - Validate: @@unique constraints on `[gradeSubjectId, name]` for Strand and `[strandId, name]` for SubStrand, `[parentId, studentId]` for ParentStudentLink, `[packId, resourceId]` for ResourcePackItem
    - _Requirements: 1.1, 1.3, 7.1, 7.7, 9.2, 12.1_

  - [x] 1.2 Run database migration and extend seed script
    - Run `npx prisma db push` (or generate migration) to apply schema changes
    - Extend `api/seed.js` with `upsert` calls for four `AcademyTier` PricingPlan records (Free KES 0, Basic KES 299, Teacher KES 499, Premium KES 999) each with the `academyTier` field set
    - Extend `api/seed.js` with 30 `CurriculumStrand` records for English Grades 7–9 (10 strands per grade: Grammar, Reading-Intensive, Reading-Extensive, Writing, Listening & Speaking, Vocabulary, Literature-Poetry, Literature-Oral, Literature-Short Stories, Literature-Analysis) using `upsert` on `gradeSubjectId + name`
    - _Requirements: 1.2, 7.5, 8.1, 8.2_

- [ ] 2. Backend Middleware & Progress Service
  - [x] 2.1 Create `api/middleware/tier.js` — `requireTier(minTier)` middleware
    - Define `TIER_RANK = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 }`
    - Read `req.user.academyTier` and `req.user.academyTierExpiresAt` (populated by `authenticate`)
    - If `academyTierExpiresAt` is non-null and in the past, fire-and-forget DB update setting `academyTier = 'FREE', academyTierExpiresAt = null`; resolve effective tier to `FREE`
    - Compare `TIER_RANK[effectiveTier] >= TIER_RANK[minTier]`; on failure return `403 { message, code: 'TIER_INSUFFICIENT' | 'TIER_EXPIRED', requiredTier, currentTier, upgradePath: '/pricing' }`
    - If DB unavailable during tier check return `403 { code: 'TIER_CHECK_FAILED' }` without modifying stored tier
    - Must chain after `authenticate` middleware
    - _Requirements: 1.6, 2.1, 2.5, 2.7, 2.8_

  - [ ]* 2.2 Write property tests for `requireTier` logic (Properties 3 and 6)
    - **Property 3: Expired tiers are treated as FREE on access check**
    - **Validates: Requirements 1.6, 2.7**
    - **Property 6: Content gate tier comparison is transitive**
    - **Validates: Requirements 2.1, 2.2**
    - Use fast-check; run minimum 100 iterations; tag with property numbers; file: `api/tests/properties/academy.properties.test.js`

  - [x] 2.3 Create `api/services/progress.js` — progress calculation utility
    - Implement `calculateProgress(attempts)` — pure function accepting array of `{ score, totalQ, subject }` objects for last-30-day attempts
    - Accumulate `scored` and `total` per subject; compute `Math.round((scored / total) * 100)` clamped to `[0, 100]`; return empty subject if no attempts
    - _Requirements: 3.6, 9.5_

  - [ ]* 2.4 Write property test for `calculateProgress` (Property 13)
    - **Property 13: Progress percentage calculation correctness**
    - **Validates: Requirements 3.6, 9.5**
    - Use fast-check; arbitrary arrays of attempt records; verify formula and empty-set returns 0; file: `api/tests/properties/academy.properties.test.js`

- [ ] 3. Backend Route Modules

  - [-] 3.1 Create `api/routes/academy.js` — subscription upgrade and tier routes
    - `GET /api/academy/subscribe/my-tier` — returns `{ academyTier, academyTierExpiresAt }` for authenticated user
    - `POST /api/academy/subscribe/upgrade` — accepts `{ tierId, phone }`, checks for existing active paid tier (reject with 409 if found), creates `Order { status: PENDING }`, triggers M-Pesa STK Push, returns `{ orderId, checkoutRequestId, message }`
    - `POST /api/academy/subscribe/mpesa/callback` — validates `ResultCode`; on success sets `Order { status: COMPLETED, mpesaReceipt }` and `User { academyTier, academyTierExpiresAt: now + 30 days }`; on failure sets `Order { status: FAILED }`
    - Auto-mark PENDING orders older than 60 s as FAILED on `GET /api/payments/status/:orderId` (add logic to existing payments route or handle in callback)
    - _Requirements: 1.4, 1.5, 1.7, 1.9, 1.10, 1.11_

  - [ ]* 3.2 Write property test for tier activation expiry (Property 2)
    - **Property 2: Tier activation sets expiry exactly 30 days forward**
    - **Validates: Requirements 1.5**
    - Use fast-check; arbitrary activation timestamps T; verify `expiresAt === T + 30*24*60*60*1000`; file: `api/tests/properties/academy.properties.test.js`

  - [-] 3.3 Create `api/routes/curriculum.js` — curriculum CRUD routes
    - `GET /api/curriculum` — list all active strands (with sub-strands) filterable by `gradeSubjectId`
    - `POST /api/curriculum/strands` — Admin only; create strand with `name` (1–100 chars validated), reject duplicates within same `gradeSubjectId` with 400; available within 5 s (no deployment)
    - `PUT /api/curriculum/strands/:id` — Admin only; update strand name or `isActive`
    - `POST /api/curriculum/sub-strands` — Admin only; create sub-strand with `name` (1–150 chars validated)
    - `PUT /api/curriculum/sub-strands/:id` — Admin only; update sub-strand
    - All responses within 3 s; error shape: `{ message, code, field? }`
    - _Requirements: 7.1, 7.4, 7.5, 7.7, 7.8, 11.1_

  - [ ]* 3.4 Write property tests for curriculum validation (Properties 10 and 11)
    - **Property 10: Curriculum label length constraints are enforced**
    - **Validates: Requirements 7.1**
    - **Property 11: Strand names are unique per grade+subject**
    - **Validates: Requirements 7.7**
    - Use fast-check; arbitrary string lengths; file: `api/tests/properties/academy.properties.test.js`

  - [-] 3.5 Create `api/routes/packs.js` — resource pack CRUD routes
    - `GET /api/packs` — list active packs; filter by `packType`, `gradeSubjectId`, `term`; enforce `requireTier('BASIC')` for REVISION_PACK, `requireTier('TEACHER')` for TEACHER_PACK
    - `GET /api/packs/:id` — pack detail with items
    - `POST /api/packs` — Admin only; create pack; validate `term` in `[1,2,3]`; 1–50 items
    - `PUT /api/packs/:id` — Admin only; update pack (title, term, minTier, isActive)
    - `POST /api/packs/:id/items` — Admin only; add resource to pack with `componentType`
    - `DELETE /api/packs/:id/items/:itemId` — Admin only; remove item
    - _Requirements: 4.1, 4.3, 5.3, 11.4, 11.5_

  - [-] 3.6 Create `api/routes/teacher.js` — teacher workspace routes
    - `GET /api/teacher/packs` — Teacher or Premium tier; list Teacher_Packs for authenticated teacher, filterable by grade and subject
    - `GET /api/teacher/schemes` — Teacher or Premium tier; schemes of work filterable by grade, subject, term
    - `GET /api/teacher/assessments` — Teacher or Premium tier; assessment materials filterable by grade, subject, type (CAT/end-of-term/revision), term
    - Log download event on resource access: write `UserDownload` record with `resourceId`, `resourceType`, UTC timestamp
    - _Requirements: 5.1, 5.3, 5.5, 5.6, 5.8_

  - [-] 3.7 Create `api/routes/lessonPlans.js` — lesson plan CRUD routes
    - `GET /api/lesson-plans` — Premium tier; list saved plans for authenticated teacher sorted by `lastModifiedAt` desc
    - `GET /api/lesson-plans/:id` — Premium tier; fetch single plan
    - `POST /api/lesson-plans` — Premium tier; create/save plan with `{ grade, subject, topic, durationMins, content }` linked to `teacherId`
    - `PUT /api/lesson-plans/:id` — Premium tier; update plan content and update `lastModifiedAt`
    - `DELETE /api/lesson-plans/:id` — Premium tier; delete plan (own plans only)
    - _Requirements: 6.1, 6.7, 6.9_

  - [ ]* 3.8 Write property test for lesson plan round-trip (Property 9)
    - **Property 9: Lesson plan save and retrieve round-trip**
    - **Validates: Requirements 6.7**
    - Use fast-check; arbitrary valid content objects; verify `content`, `grade`, `subject`, `topic`, `durationMins`, `teacherId` round-trip unchanged; file: `api/tests/properties/academy.properties.test.js`

  - [-] 3.9 Create `api/routes/parent.js` — parent hub routes
    - `GET /api/parent/students` — list linked students for authenticated parent
    - `POST /api/parent/students/link` — accept `{ studentEmail }`; verify email matches registered STUDENT; enforce max 5 links per parent (reject 4xx if at limit); create `ParentStudentLink`; trigger notification email to student within 60 s
    - `GET /api/parent/students/:studentId/progress` — return `calculateProgress` results + download history for linked student (30-day window)
    - `GET /api/parent/resources` — home-learning resources filtered by grade/subject, gated by parent's tier
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ]* 3.10 Write property test for parent link limit (Property 12)
    - **Property 12: Parent link limit is enforced**
    - **Validates: Requirements 9.2**
    - Use fast-check; generate parent with N ≥ 5 existing links; verify 6th request is rejected; file: `api/tests/properties/academy.properties.test.js`

  - [-] 3.11 Create `api/routes/progress.js` — student progress routes
    - `GET /api/progress/:userId` — authenticated; calls `calculateProgress` with user's QuizAttempt records from last 30 days; returns `ProgressEntry[]` per subject; update within 60 s of quiz completion
    - Validate that requesting user is the student themselves, their linked parent, or an Admin
    - _Requirements: 3.6, 3.7, 8.5, 9.5_

- [ ] 4. Mount Routes in `api/index.js`
  - [-] 4.1 Add seven new route mounts to `api/index.js`
    - `app.use('/api/academy', require('./routes/academy'))`
    - `app.use('/api/curriculum', require('./routes/curriculum'))`
    - `app.use('/api/packs', require('./routes/packs'))`
    - `app.use('/api/teacher', require('./routes/teacher'))`
    - `app.use('/api/lesson-plans', require('./routes/lessonPlans'))`
    - `app.use('/api/parent', require('./routes/parent'))`
    - `app.use('/api/progress', require('./routes/progress'))`
    - Auto-mark PENDING-and-stale payment orders as FAILED inside the existing `GET /api/payments/status/:orderId` handler in `api/routes/payments.js` (check `order.createdAt + 60s` vs now)
    - _Requirements: 1.10, 12.3_

- [x] 5. Frontend API Types & Library Extensions
  - [x] 5.1 Extend `web/src/lib/api.ts` with Academy types and API namespaces
    - Add TypeScript types: `AcademyTier`, `CurriculumStrand`, `CurriculumSubStrand`, `ResourcePack`, `ResourcePackItem`, `LessonPlan`, `LessonPlanContent`, `ProgressEntry`
    - Add API namespaces following the existing `request<T>()` wrapper: `academyApi`, `curriculumApi`, `packsApi`, `teacherApi`, `lessonPlansApi`, `parentApi`, `progressApi`
    - Each namespace exposes typed async functions corresponding to the routes defined in Task 3
    - _Requirements: 2.5, 3.1, 4.1, 5.1, 6.1, 9.1_

- [ ] 6. Shared UI Components
  - [-] 6.1 Create `web/src/components/TierBadge.tsx`
    - Props: `{ tier: AcademyTier; expiresAt?: string | null }`
    - Colour mapping using existing CSS variables: FREE → `--black-border`/`--white-muted`; BASIC → `--green`; TEACHER → `--gold`; PREMIUM → green→gold gradient
    - _Requirements: 3.2, 9.9_

  - [-] 6.2 Create `web/src/components/UpgradePrompt.tsx`
    - Props: `{ requiredTier: 'BASIC' | 'TEACHER' | 'PREMIUM'; mode: 'modal' | 'inline'; onClose?: () => void }`
    - Inline: banner card with lock icon, tier name, feature list, CTA button linking to `/pricing`
    - Modal: dark overlay wrapping inline content; backdrop click calls `onClose`
    - Renders when `TIER_INSUFFICIENT` or `TIER_EXPIRED` error codes returned from API
    - _Requirements: 2.2, 2.7, 3.11, 4.8, 5.2, 6.2_

  - [~] 6.3 Create `web/src/components/CurriculumLabel.tsx`
    - Props: `{ strand?: string; subStrand?: string; size?: 'sm' | 'md' }`
    - Two pills side-by-side; each label truncated at 50 chars with ellipsis; "Not specified" fallback for undefined fields
    - _Requirements: 4.7, 5.7, 7.3_

  - [~] 6.4 Create `web/src/components/ProgressChart.tsx`
    - Props: `{ data: Array<{ subject: string; percentage: number }> }`
    - Horizontal bar chart with inline `div` widths (no external chart library); `--green` fill; gold accent for percentage labels
    - _Requirements: 3.6, 9.5_

  - [~] 6.5 Create `web/src/components/PackCard.tsx`
    - Props: `{ pack: ResourcePack; userTier: AcademyTier; onSelect: (id: string) => void }`
    - Show: title, grade/subject badge, term badge, component count, tier gate indicator (green checkmark if accessible, lock icon + tier name if not)
    - _Requirements: 4.3, 5.3_

  - [~] 6.6 Create `web/src/components/LessonPlanEditor.tsx`
    - Props: `{ plan: LessonPlan; readOnly?: boolean; onChange?: (updated: LessonPlan) => void }`
    - Render each JSON section as editable `textarea` with section label; "Save" button calls `onChange`; "Last saved" timestamp when `readOnly=false`
    - Preserve unsaved edits in component state; 503/504 error surfaces retryable banner
    - _Requirements: 6.3, 6.6, 6.7_

- [ ] 7. New Frontend Pages
  - [~] 7.1 Create `web/src/app/student-hub/page.tsx`
    - Requires STUDENT role; FREE tier minimum; redirect unauthenticated users to `/login`
    - Show: `TierBadge` with tier name and expiry (DD/MM/YYYY format); purchased/accessible resources grouped by subject then grade; quiz attempt history sorted by date desc (quiz title, date DD/MM/YYYY, score, total, percentage); `ProgressChart` with 30-day subject percentages
    - Grade/subject filter stored in `sessionStorage` key `getrij_student_filter`
    - Empty state if FREE tier + no purchases: show 3 free resources + upgrade CTA to `/pricing`
    - Expired tier state: restrict paid resources, show renewal CTA
    - Surface curriculum-mapped content filtered by selected grade/subject
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8, 3.9, 3.10, 3.11_

  - [~] 7.2 Create `web/src/app/teacher-hub/page.tsx`
    - Requires TEACHER role + TEACHER or PREMIUM tier; show `UpgradePrompt` if tier insufficient
    - Library of Teacher_Packs browsable by grade/subject; each pack listing shows title, grade, subject, component types
    - Structured pack preview with per-component download access controlled by tier; show upgrade prompt for inaccessible components
    - Schemes of work section (filterable by grade, subject, term); assessment materials section (filterable by grade, subject, type, term)
    - `CurriculumLabel` on every resource card; "My Lesson Plans" list sorted by `lastModifiedAt` desc; link to `/lesson-planner`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.9_

  - [~] 7.3 Create `web/src/app/parent-hub/page.tsx`
    - Requires PARENT role; FREE tier minimum; redirect unauthenticated users to `/login`
    - Show: tier badge with expiry (DD/MM/YYYY); linked students list with progress report per student (quiz scores per subject + download history, 30-day window); `ProgressChart` per linked student
    - Link student form: input email, validate against API, reject if not found (retain email), enforce 5-link max
    - Empty state if no linked students: explain how to link via email
    - Home-learning resources filterable by grade/subject, gated by parent's tier; holiday revision section with Revision_Packs labelled by term/grade
    - _Requirements: 9.1, 9.2, 9.3, 9.5, 9.6, 9.7, 9.8, 9.9_

  - [~] 7.4 Create `web/src/app/courses/page.tsx`
    - Public page (no auth required); list available subject programmes filterable by grade and subject
    - Each item labelled as FREE or minimum tier required (using `TierBadge` or tier label)
    - _Requirements: 10.6_

  - [~] 7.5 Create `web/src/app/lesson-planner/page.tsx`
    - Requires TEACHER role + PREMIUM tier; show `UpgradePrompt` (modal mode) if tier insufficient
    - Form fields: grade (select), subject (select), topic (text, 1–150 chars), duration (number, 20–120 min)
    - On submit: call `/api/lesson-plan` Next.js route; show loading state; render result in `LessonPlanEditor`
    - Validation: display error identifying out-of-bounds field; retain all other input values on error
    - 503/504 error: show retryable error banner, preserve form input
    - Save button: call `lessonPlansApi.create()`; show "Last saved" timestamp
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [~] 7.6 Create `web/src/app/english-mastery/page.tsx`
    - Public page (no auth required)
    - Content grouped by Grade (7, 8, 9) then by Strand (Grammar, Reading-Intensive, Reading-Extensive, Writing, Listening & Speaking, Vocabulary, Literature strands)
    - Load grouped listing within 3 s; access status indicator per item (FREE / tier required, updated within 5 s of tier change)
    - Show upgrade message and block access for items above user's tier
    - _Requirements: 8.1, 8.2, 8.3, 8.6, 8.7_

- [ ] 8. Next.js API Route — Lesson Plan Generation
  - [~] 8.1 Create `web/src/app/api/lesson-plan/route.ts`
    - `POST /api/lesson-plan`; body: `{ grade, subject, topic, durationMins }`
    - Validate: `topic` 1–150 chars, `durationMins` integer 20–120; return `400 { error, field }` on violation — no Claude call made
    - Send structured prompt to Claude 3.5 Sonnet: act as KICD-certified CBC expert; return only JSON with keys `learningOutcomes`, `introduction`, `mainActivities`, `resources`, `differentiation`, `assessment`, `reflection`
    - Parse response with `JSON.parse()`; on failure extract first `{...}` block and retry; on second failure return `503 { error: 'AI returned invalid response', retryable: true }`
    - 28-second timeout → `504 { error: 'Generation timed out. Please try again.', retryable: true }`
    - Missing Claude API key → `503 { error: 'AI service not configured' }`
    - _Requirements: 6.1, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 8.2 Write property test for lesson plan input validation (Property 8)
    - **Property 8: Lesson plan input validation rejects out-of-bounds values**
    - **Validates: Requirements 6.4**
    - Use fast-check; arbitrary topic lengths and durationMins values; verify 400 returned and no Claude call for out-of-bounds; file: `api/tests/properties/academy.properties.test.js`

- [ ] 9. Updated Existing Frontend Pages
  - [~] 9.1 Update `web/src/app/dashboard/page.tsx` — role-based hub redirects
    - After `authApi.me()` resolves: if `user.role === 'STUDENT'` redirect to `/student-hub`; if `TEACHER` redirect to `/teacher-hub`; if `PARENT` redirect to `/parent-hub`; ADMIN/SUPER_ADMIN remain on `/dashboard`
    - _Requirements: 3.1, 5.1, 9.1, 10.2_

  - [~] 9.2 Update `web/src/app/pricing/page.tsx` — four Academy tiers with M-Pesa upgrade flow
    - List all four tiers (Free, Basic, Teacher, Premium) with KES prices per month and included features per tier
    - Upgrade CTA button for each paid tier: POST to `/api/academy/subscribe/upgrade` with `{ tierId, phone }`; show STK push confirmation message; poll `/api/payments/status/:orderId` until COMPLETED or FAILED
    - Show error message on payment failure (FAILED/TIMED_OUT); do not alter displayed tier until COMPLETED
    - Admin price updates reflected without code deployment
    - _Requirements: 1.2, 1.4, 1.9, 1.10, 2.2, 10.5_

  - [~] 9.3 Update `web/src/app/page.tsx` — navigation and role-based welcome section
    - Navigation bar: Home, Courses, Resources, Teacher Hub, Student Hub, Pricing, Login, Contact (in that order)
    - Unauthenticated or ADMIN users: standard nav
    - Authenticated STUDENT: personalised welcome with display name + direct link to Student_Hub
    - Authenticated TEACHER: personalised welcome with display name + direct link to Teacher_Hub
    - Colour palette: `--black`, `--white`, `--green`, `--gold` only — no new brand colours
    - _Requirements: 10.1, 10.3, 10.4, 10.7_

  - [~] 9.4 Update `web/src/app/admin/page.tsx` — curriculum map tab, packs tab, subscription revenue
    - Add Curriculum_Map tab: view/add/edit/deactivate Strands and SubStrands per grade and subject; enforce name length validation (1–100 / 1–150); reject duplicate names with validation error; available within 5 s of creation without deployment
    - Add Packs tab: create/edit/deactivate Revision_Packs and Teacher_Packs; assign 1–50 resources, grade, subject, term; enforce Strand + SubStrand assignment on REVISION/NOTES resources before save
    - Subscription revenue section: KES totals grouped by tier for current calendar month, updated within 60 s of new payment
    - Tier price management: list active tier configs with KES price; allow update to value 1–999,999 KES; apply to future orders only
    - _Requirements: 7.2, 7.3, 7.6, 7.7, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8_

- [x] 10. Property-Based Test File Bootstrap
  - [x] 10.1 Install fast-check and create test bootstrap for `api/tests/properties/academy.properties.test.js`
    - Install `fast-check` as a dev dependency in `api/`: `npm install --save-dev fast-check`
    - Create test file with imports and `describe('Getrij Academy — Property-Based Tests', ...)` scaffold
    - Add unit test stubs for all 8 PBT properties (Properties 1, 2, 3, 6, 7, 8, 10, 13) ready for implementation in sub-tasks 2.2, 2.4, 3.2, 3.4, 3.10, 8.2
    - _Requirements: (testing infrastructure)_

  - [ ]* 10.2 Write property test for new user default FREE tier (Property 1)
    - **Property 1: New users default to FREE tier**
    - **Validates: Requirements 1.3**
    - Use fast-check; arbitrary valid registration data (name, email, password); verify `academyTier === 'FREE'` and `academyTierExpiresAt === null` after registration; file: `api/tests/properties/academy.properties.test.js`

  - [ ]* 10.3 Write property test for free resource bypass (Property 7)
    - **Property 7: Free resources bypass tier gating**
    - **Validates: Requirements 2.6**
    - Use fast-check; arbitrary `AcademyTier` values and `isFree=true` resources; verify access granted for any authenticated user regardless of tier; file: `api/tests/properties/academy.properties.test.js`

- [~] 11. Checkpoint — Backend Integration Verification
  - Ensure all new Express routes are mounted, `prisma db push` has run successfully, and seed data is applied
  - Verify `requireTier` chains correctly after `authenticate` on all new routes
  - Ensure all tests pass; ask the user if questions arise.

- [~] 12. Checkpoint — Frontend Integration Verification
  - Ensure all new pages render without errors and hub redirects work from `/dashboard`
  - Verify `UpgradePrompt` shows for users accessing gated content below minimum tier
  - Ensure navigation bar order and role-based welcome sections match requirements
  - Ensure all tests pass; ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP implementation
- Each task references specific requirements for traceability
- The design uses JavaScript (Express/Node.js) for the API and TypeScript (Next.js App Router) for the frontend — no language selection needed
- Property-based tests use **fast-check** (see design.md Testing Strategy); minimum 100 iterations per property
- Properties 4, 5, 9, 11, and 12 involving DB writes are covered by integration tests (not PBT) — see design.md
- All new UI components use only existing CSS variables (`--green`, `--gold`, `--black`, `--white` family) — no new brand colours
- Stage 3 models (`MyCourse`, `MyTest`, `MyResult`, `MyProgress`) are schema-only — no UI or routes built in Stage 2
- The schema migration is purely additive (no columns dropped/renamed) — safe for zero-downtime apply on Supabase
- Checkpoints ensure incremental validation before moving to the next phase

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "10.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.3", "5.1"] },
    { "id": 2, "tasks": ["2.2", "2.4", "3.1", "3.3", "3.5", "3.6", "3.7", "3.9", "3.11", "4.1", "6.1", "6.2", "6.3", "6.4", "6.5", "6.6"] },
    { "id": 3, "tasks": ["3.2", "3.4", "3.8", "3.10", "7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "8.1", "10.2", "10.3"] },
    { "id": 4, "tasks": ["8.2", "9.1", "9.2", "9.3", "9.4"] }
  ]
}
```
