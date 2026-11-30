# Design Document — Getrij Academy

## Overview

Getrij Academy evolves the platform from a resource marketplace into a structured learning environment for the Kenyan CBC curriculum. It adds a tiered subscription system, three role-specific hubs (Student, Teacher, Parent), curriculum mapping infrastructure, and an AI-powered Lesson Planner — all built on top of the existing Node.js/Prisma/Next.js stack without replacing any existing functionality.

The design is additive. Every existing route, page, and schema model continues to work unchanged. New capabilities are introduced as new routes, new schema models, new Next.js pages, and a small set of shared components.

### Stage Context

This design covers **Stage 2** of the platform roadmap. Stage 3 data models (MyCourse, MyTest, MyResult, MyProgress) are included in the schema but no UI is built for them. The architecture is designed so that activating Stage 3 is a matter of building UI and routes on top of already-present data structures.

---

## Architecture

### High-Level Component Map

```mermaid
graph TD
  subgraph Browser["Browser (Next.js App Router)"]
    Landing["/  Landing Page"]
    StudentHub["/student-hub"]
    TeacherHub["/teacher-hub"]
    ParentHub["/parent-hub"]
    Pricing["/pricing  (updated)"]
    Courses["/courses"]
    LessonPlanner["/lesson-planner"]
    Admin["/admin  (updated)"]
    Dashboard["/dashboard  (updated redirect)"]
    Components["Shared Components\nTierBadge · UpgradePrompt\nProgressChart · PackCard\nCurriculumLabel · LessonPlanEditor"]
  end

  subgraph NextAPI["Next.js API Routes"]
    AIRoute["/api/ai  (existing)"]
    LPRoute["/api/lesson-plan  (new)"]
  end

  subgraph ExpressAPI["Express API (port 5000)"]
    Auth["/api/auth  (existing)"]
    Resources["/api/resources  (existing)"]
    Payments["/api/payments  (existing)"]
    AcademySubscribe["/api/academy/subscribe  (new)"]
    Curriculum["/api/curriculum  (new)"]
    Packs["/api/packs  (new)"]
    Teacher["/api/teacher  (new)"]
    LessonPlans["/api/lesson-plans  (new)"]
    ParentAPI["/api/parent  (new)"]
    Progress["/api/progress  (new)"]
    Quizzes["/api/quizzes  (existing)"]
    AdminRoutes["/api/admin  (updated)"]
  end

  subgraph DB["PostgreSQL via Prisma"]
    ExistingModels["User · Resource · Quiz\nOrder · Subscription\nPricingPlan · UserDownload"]
    NewModels["CurriculumStrand\nCurriculumSubStrand\nResourcePack · ResourcePackItem\nLessonPlan · ParentStudentLink"]
    Stage3["MyCourse · MyTest\nMyResult · MyProgress\n(schema only, Stage 3)"]
  end

  Browser --> NextAPI
  Browser --> ExpressAPI
  NextAPI --> ExpressAPI
  LPRoute --> Claude["Claude 3.5 Sonnet (Anthropic API)"]
  ExpressAPI --> DB
  AcademySubscribe --> Safaricom["Safaricom M-Pesa API"]
```

### Request Flow: Tier-Gated API Request

```mermaid
sequenceDiagram
  participant C as Client
  participant M as authenticate middleware
  participant T as requireTier middleware
  participant R as Route Handler
  participant DB as Prisma/DB

  C->>M: GET /api/packs?packType=REVISION_PACK (Bearer token)
  M->>DB: user.findUnique(decoded.userId)
  DB-->>M: user { academyTier, academyTierExpiresAt, ... }
  M-->>T: req.user populated
  T->>T: Check expiresAt — if past, treat tier as FREE
  T->>T: Compare user tier rank vs required tier rank
  alt Insufficient tier
    T-->>C: 403 { message, requiredTier, upgradePath }
  else Sufficient tier
    T-->>R: next()
    R->>DB: query packs
    DB-->>R: packs[]
    R-->>C: 200 { packs }
  end
```

### Subscription Upgrade Flow (M-Pesa)

```mermaid
sequenceDiagram
  participant U as User (Browser)
  participant API as /api/academy/subscribe/upgrade
  participant MP as Safaricom STK Push
  participant CB as /api/academy/subscribe/mpesa/callback
  participant DB as Prisma/DB

  U->>API: POST { tierId, phone }
  API->>DB: Check for existing active paid tier → reject if found
  API->>DB: Create Order { status: PENDING }
  API->>MP: STK Push request
  MP-->>API: { CheckoutRequestID }
  API-->>U: { orderId, checkoutRequestId, message }
  Note over U: User receives PIN prompt on phone
  MP->>CB: Callback { ResultCode, CheckoutRequestID, ... }
  CB->>DB: Order.updateMany({ checkoutRequestId, status: PENDING })
  alt ResultCode === 0 (success)
    CB->>DB: Order { status: COMPLETED, mpesaReceipt }
    CB->>DB: User { academyTier, academyTierExpiresAt: now+30days }
  else ResultCode !== 0 (failure)
    CB->>DB: Order { status: FAILED }
  end
  Note over U: Client polls /api/payments/status/:orderId
```

---

## Components and Interfaces

### Backend Middleware

#### `requireTier(minTier)` — `api/middleware/tier.js`

```
requireTier(minTier: 'FREE' | 'BASIC' | 'TEACHER' | 'PREMIUM') => Express middleware
```

The tier hierarchy for comparison: `FREE=0, BASIC=1, TEACHER=2, PREMIUM=3`.

Logic:
1. Read `req.user.academyTier` and `req.user.academyTierExpiresAt` (populated by `authenticate` middleware — requires `authenticate` to run first).
2. If `academyTierExpiresAt` is not null and is in the past, resolve effective tier to `FREE` and **update** `user.academyTier = 'FREE', academyTierExpiresAt = null` in the DB in a fire-and-forget call.
3. Compare `TIER_RANK[effectiveTier] >= TIER_RANK[minTier]`.
4. If insufficient: `res.status(403).json({ message, requiredTier: minTier, currentTier: effectiveTier, upgradePath: '/pricing' })`.
5. Otherwise: `next()`.

This replaces role-specific checks for tier-gated routes and chains after `authenticate`.

#### Updated `authenticate` — `api/middleware/auth.js`

The existing `authenticate` middleware fetches the user but does not currently select `academyTier` / `academyTierExpiresAt`. When those fields are added to the User model, `prisma.user.findUnique` already returns all fields by default, so no code change is needed in `authenticate.js` itself — the fields will be available on `req.user` automatically after the migration.

### Backend Route Modules (new files)

| File | Prefix | Key responsibilities |
|---|---|---|
| `api/routes/academy.js` | `/api/academy/subscribe` | Tier upgrade STK push, M-Pesa callback, `GET /my-tier` |
| `api/routes/curriculum.js` | `/api/curriculum` | CRUD for strands and sub-strands |
| `api/routes/packs.js` | `/api/packs` | List/get/create/update/deactivate resource packs |
| `api/routes/teacher.js` | `/api/teacher` | Teacher-specific pack/scheme/assessment views |
| `api/routes/lessonPlans.js` | `/api/lesson-plans` | Lesson plan CRUD (`generate` endpoint calls Next.js API) |
| `api/routes/parent.js` | `/api/parent` | Student linking, progress, home-learning resources |
| `api/routes/progress.js` | `/api/progress` | 30-day rolling quiz stats per subject |

All new route files follow the same Express 5 pattern used in the existing codebase: `require('../middleware/auth')` for `authenticate` and `requireAdmin` where needed, Prisma for DB access, consistent error shape `{ message: string }`.

### Frontend Pages (new)

| Route | File | Auth required | Min tier |
|---|---|---|---|
| `/student-hub` | `web/src/app/student-hub/page.tsx` | STUDENT role | FREE |
| `/teacher-hub` | `web/src/app/teacher-hub/page.tsx` | TEACHER role | TEACHER |
| `/parent-hub` | `web/src/app/parent-hub/page.tsx` | PARENT role | FREE |
| `/courses` | `web/src/app/courses/page.tsx` | None (public) | — |
| `/lesson-planner` | `web/src/app/lesson-planner/page.tsx` | TEACHER role | PREMIUM |
| `/english-mastery` | `web/src/app/english-mastery/page.tsx` | None (public) | — |

Updated pages: `/pricing`, `/dashboard`, `/`, `/admin` — existing files edited in-place.

### Frontend Shared Components — `web/src/components/`

All components are client components (`"use client"`), typed in TypeScript, and styled exclusively with the existing CSS variables and Tailwind classes.

#### `TierBadge.tsx`

```tsx
type Props = { tier: 'FREE' | 'BASIC' | 'TEACHER' | 'PREMIUM'; expiresAt?: string | null }
```

Renders a coloured pill. Color mapping:
- FREE → `--white-muted` border, muted text
- BASIC → `--green` border, green text
- TEACHER → `--gold` border, gold text
- PREMIUM → gradient border (green→gold), gradient text

#### `UpgradePrompt.tsx`

```tsx
type Props = {
  requiredTier: 'BASIC' | 'TEACHER' | 'PREMIUM';
  mode: 'modal' | 'inline';
  onClose?: () => void;
}
```

Inline variant: a banner card with lock icon, tier name, feature list, and a CTA button linking to `/pricing`.  
Modal variant: wraps the same content in a dark overlay with backdrop click to close.

#### `CurriculumLabel.tsx`

```tsx
type Props = { strand?: string; subStrand?: string; size?: 'sm' | 'md' }
```

Renders two pills side-by-side. Each label truncated at 50 chars with ellipsis. Falls back to "Not specified" for undefined fields.

#### `ProgressChart.tsx`

```tsx
type Props = { data: Array<{ subject: string; percentage: number }> }
```

A horizontal bar chart rendered with inline `div` widths (no external charting library to avoid adding dependencies). Each bar uses `--green` fill with a gold accent for the percentage label. Shows subject name on the left, percentage on the right.

#### `PackCard.tsx`

```tsx
type Props = {
  pack: ResourcePack;
  userTier: AcademyTier;
  onSelect: (id: string) => void;
}
```

Displays pack title, grade/subject badge, term badge, component count, and a tier gate indicator (green checkmark if accessible, lock icon + tier name if not).

#### `LessonPlanEditor.tsx`

```tsx
type Props = {
  plan: LessonPlan;
  readOnly?: boolean;
  onChange?: (updated: LessonPlan) => void;
}
```

Renders each JSON section of the lesson plan content as an editable `textarea` with a section label. Provides a "Save" button that calls the parent's `onChange`. Shows a "Last saved" timestamp when `readOnly=false`.

### Next.js API Route — Lesson Plan Generation

**File:** `web/src/app/api/lesson-plan/route.ts`

```
POST /api/lesson-plan
Body: { grade: string, subject: string, topic: string, durationMins: number }
Response: { plan: LessonPlanContent }
```

Validation (before hitting Claude):
- `topic`: 1–150 characters
- `durationMins`: 20–120 (integer)
- Both fields required; returns `400` with `{ error, field }` on violation.

The route sends a structured prompt to Claude 3.5 Sonnet instructing it to return **only valid JSON** with the following keys: `learningOutcomes` (string[]), `introduction` (string), `mainActivities` (string[]), `resources` (string[]), `differentiation` (string), `assessment` (string), `reflection` (string).

Timeout: if Claude does not respond within 28 seconds, the route returns `{ error: 'Generation timed out. Please try again.', retryable: true }` with status `504`.

---

## Data Models

### New Prisma Schema Additions

```prisma
// ─── Academy Tier ────────────────────────────────────────────
enum AcademyTier {
  FREE
  BASIC
  TEACHER
  PREMIUM
}

// ─── User model additions ────────────────────────────────────
// Add to existing User model:
//   academyTier          AcademyTier  @default(FREE)
//   academyTierExpiresAt DateTime?
//   lessonPlans          LessonPlan[]
//   parentLinks          ParentStudentLink[] @relation("ParentLinks")
//   studentLinks         ParentStudentLink[] @relation("StudentLinks")

// ─── Resource model additions ────────────────────────────────
// Add to existing Resource model:
//   strandId    String?
//   strand      CurriculumStrand?    @relation(fields: [strandId], references: [id])
//   subStrandId String?
//   subStrand   CurriculumSubStrand? @relation(fields: [subStrandId], references: [id])
//   packItems   ResourcePackItem[]

// ─── Quiz model additions ────────────────────────────────────
// Add to existing Quiz model:
//   strandId  String?
//   strand    CurriculumStrand? @relation(fields: [strandId], references: [id])

// ─── Curriculum Map ──────────────────────────────────────────
model CurriculumStrand {
  id             String               @id @default(cuid())
  name           String               // 1–100 chars, validated at API layer
  gradeSubjectId String
  gradeSubject   GradeSubject         @relation(fields: [gradeSubjectId], references: [id])
  isActive       Boolean              @default(true)
  subStrands     CurriculumSubStrand[]
  resources      Resource[]
  quizzes        Quiz[]
  createdAt      DateTime             @default(now())

  @@unique([gradeSubjectId, name])
}

model CurriculumSubStrand {
  id              String          @id @default(cuid())
  name            String          // 1–150 chars, validated at API layer
  strandId        String
  strand          CurriculumStrand @relation(fields: [strandId], references: [id])
  learningOutcome String?
  isActive        Boolean         @default(true)
  resources       Resource[]
  createdAt       DateTime        @default(now())

  @@unique([strandId, name])
}

// ─── Resource Packs ─────────────────────────────────────────
enum PackType {
  REVISION_PACK
  TEACHER_PACK
}

enum PackComponentType {
  GRAMMAR
  COMPREHENSION
  WRITING
  ORAL_SKILLS
  LITERATURE
  ANSWER_KEY
  MARKING_GUIDE
  SCHEME_OF_WORK
  LESSON_PLAN
  ASSESSMENT
  ACTIVITY
  REMEDIAL
  ENRICHMENT
}

model ResourcePack {
  id             String            @id @default(cuid())
  title          String
  packType       PackType
  gradeSubjectId String
  gradeSubject   GradeSubject      @relation(fields: [gradeSubjectId], references: [id])
  term           Int               // 1, 2, or 3 — validated at API layer
  minTier        AcademyTier       @default(BASIC)
  isActive       Boolean           @default(true)
  createdById    String?
  createdBy      User?             @relation(fields: [createdById], references: [id])
  items          ResourcePackItem[]
  createdAt      DateTime          @default(now())
  updatedAt      DateTime          @updatedAt
}

model ResourcePackItem {
  id            String            @id @default(cuid())
  packId        String
  pack          ResourcePack      @relation(fields: [packId], references: [id], onDelete: Cascade)
  resourceId    String
  resource      Resource          @relation(fields: [resourceId], references: [id])
  componentType PackComponentType

  @@unique([packId, resourceId])
}

// ─── Lesson Plans ────────────────────────────────────────────
model LessonPlan {
  id             String   @id @default(cuid())
  teacherId      String
  teacher        User     @relation(fields: [teacherId], references: [id])
  grade          String
  subject        String
  topic          String   // 1–150 chars
  durationMins   Int      // 20–120
  content        Json     // { learningOutcomes, introduction, mainActivities, resources, differentiation, assessment, reflection }
  lastModifiedAt DateTime @default(now())
  createdAt      DateTime @default(now())
}

// ─── Parent-Student Link ─────────────────────────────────────
model ParentStudentLink {
  id        String   @id @default(cuid())
  parentId  String
  parent    User     @relation("ParentLinks", fields: [parentId], references: [id])
  studentId String
  student   User     @relation("StudentLinks", fields: [studentId], references: [id])
  linkedAt  DateTime @default(now())

  @@unique([parentId, studentId])
}

// ─── Stage 3 Placeholder Models (schema only, no UI) ─────────
model MyCourse {
  id         String   @id @default(cuid())
  userId     String
  courseId   String
  enrolledAt DateTime @default(now())
  // Future: relations to Course model when Stage 3 is built
}

model MyTest {
  id          String   @id @default(cuid())
  userId      String
  testId      String
  scheduledAt DateTime?
  createdAt   DateTime @default(now())
}

model MyResult {
  id          String   @id @default(cuid())
  userId      String
  testId      String
  score       Int
  totalMarks  Int
  completedAt DateTime @default(now())
}

model MyProgress {
  id        String   @id @default(cuid())
  userId    String
  subjectId String
  metric    Json     // aggregated metrics, schema TBD in Stage 3
  updatedAt DateTime @updatedAt
}
```

### Data Flow: Progress Report Calculation

The progress calculation is a pure function of QuizAttempt records. It lives in a shared utility `api/services/progress.js`:

```
calculateProgress(attempts: QuizAttempt[]) =>
  Map<subjectName, { scored: number, total: number, percentage: number }>
```

For each attempt in the last 30 calendar days, it accumulates `score` into `scored` and `totalQ` into `total` per subject. The final percentage is `Math.round((scored / total) * 100)`. If no attempts exist for a subject the map simply won't contain that subject — the API returns `0%` for missing subjects.

### AcademyTier Pricing Plans (seed data — stored as PricingPlan records)

| Name | AcademyTier | planType | priceKes | durationDays |
|---|---|---|---|---|
| Free | FREE | MONTHLY_SUB | 0 | — |
| Basic | BASIC | MONTHLY_SUB | 299 | 30 |
| Teacher | TEACHER | MONTHLY_SUB | 499 | 30 |
| Premium | PREMIUM | MONTHLY_SUB | 999 | 30 |

PricingPlan records are reused from the existing model. A new `academyTier` field is added to `PricingPlan` to link a plan to the tier it activates.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: New users default to FREE tier

*For any* newly registered user (any valid name, email, password combination), after successful registration, the user's `academyTier` SHALL equal `FREE` and `academyTierExpiresAt` SHALL be `null`.

**Validates: Requirements 1.3**

---

### Property 2: Tier activation sets expiry exactly 30 days forward

*For any* successful M-Pesa callback (ResultCode = 0) processed at timestamp T, the activated user's `academyTierExpiresAt` SHALL equal T + 30 calendar days (to the second), regardless of the tier being activated or the user's previous state.

**Validates: Requirements 1.5**

---

### Property 3: Expired tiers are treated as FREE on access check

*For any* user whose `academyTierExpiresAt` is a datetime in the past, when `requireTier` evaluates their effective tier, the result SHALL be `FREE` — even if `academyTier` in the database still shows a paid tier.

**Validates: Requirements 1.6, 2.7**

---

### Property 4: No concurrent active paid tiers

*For any* user who already holds an active paid tier (BASIC, TEACHER, or PREMIUM) with a future `academyTierExpiresAt`, a subsequent upgrade request SHALL be rejected with a 4xx error and the user's tier SHALL remain unchanged.

**Validates: Requirements 1.7**

---

### Property 5: Failed payments preserve user tier

*For any* M-Pesa callback with ResultCode ≠ 0, the associated order's `paymentStatus` SHALL become `FAILED`, and the requesting user's `academyTier` and `academyTierExpiresAt` SHALL remain identical to their values before the payment was initiated.

**Validates: Requirements 1.9**

---

### Property 6: Content gate tier comparison is transitive

*For any* `(userTier, minTier)` pair, access SHALL be granted if and only if `TIER_RANK[userTier] >= TIER_RANK[minTier]`, where `TIER_RANK = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 }`. This means PREMIUM always passes any tier check, FREE only passes FREE checks, and no tier grants access above its rank.

**Validates: Requirements 2.1, 2.2**

---

### Property 7: Free resources bypass tier gating

*For any* resource where `isFree = true`, the content gate SHALL grant download access to any authenticated user regardless of their `academyTier` value (FREE, BASIC, TEACHER, or PREMIUM, expired or not).

**Validates: Requirements 2.6**

---

### Property 8: Lesson plan input validation rejects out-of-bounds values

*For any* lesson plan generation request where `topic.length < 1`, `topic.length > 150`, `durationMins < 20`, or `durationMins > 120`, the API SHALL return a 400 error identifying the out-of-bounds field, and no Claude API call SHALL be made.

**Validates: Requirements 6.4**

---

### Property 9: Lesson plan save and retrieve round-trip

*For any* lesson plan with valid content (all required JSON keys present and non-empty), saving then retrieving it by ID SHALL return an object whose `content`, `grade`, `subject`, `topic`, `durationMins`, and `teacherId` fields are equal to those in the save request.

**Validates: Requirements 6.7**

---

### Property 10: Curriculum label length constraints are enforced

*For any* CurriculumStrand creation request where `name.length < 1` or `name.length > 100`, or CurriculumSubStrand creation where `name.length < 1` or `name.length > 150`, the API SHALL reject the request with a 400 error, and no record SHALL be created.

**Validates: Requirements 7.1**

---

### Property 11: Strand names are unique per grade+subject

*For any* two CurriculumStrand records sharing the same `gradeSubjectId`, their `name` values SHALL be distinct. Attempting to create a duplicate (same `gradeSubjectId` + `name`) SHALL be rejected with a 400 error.

**Validates: Requirements 7.7**

---

### Property 12: Parent link limit is enforced

*For any* parent who already has N linked student accounts, if N ≥ 5, a new student link request SHALL be rejected with a 4xx error and the parent's linked student count SHALL remain N.

**Validates: Requirements 9.2**

---

### Property 13: Progress percentage calculation correctness

*For any* set of QuizAttempt records for a given user and subject within the last 30 days, the computed percentage SHALL equal `Math.round((sum of scores / sum of totalQ) * 100)`, clamped to `[0, 100]`. For an empty set, the percentage SHALL be exactly `0`.

**Validates: Requirements 3.6, 9.5**

---

## Error Handling

### API Error Response Shape

All Express routes return a consistent error envelope:

```json
{
  "message": "Human-readable description",
  "code": "MACHINE_READABLE_CODE",
  "field": "fieldName (optional, for validation errors)",
  "requiredTier": "BASIC (optional, for 403 tier errors)",
  "upgradePath": "/pricing (optional, for 403 tier errors)"
}
```

### Tier Middleware Error Responses

| Condition | HTTP Status | `code` |
|---|---|---|
| Tier insufficient | 403 | `TIER_INSUFFICIENT` |
| Tier expired | 403 | `TIER_EXPIRED` |
| DB unavailable during tier check | 403 | `TIER_CHECK_FAILED` |

When `code = TIER_CHECK_FAILED` (DB error), the user's stored tier is **not modified** — the 403 is a transient denial only, per Requirement 2.8.

### M-Pesa Timeout Handling

The academy subscribe route sets a 60-second deadline for the STK push callback. A background job (or a cron-like check on the next poll of `/api/payments/status/:orderId`) compares `order.createdAt + 60s` against the current time. If elapsed and still `PENDING`, the order is updated to `FAILED` with `mpesaReceipt = 'TIMED_OUT'`. The user's tier is unchanged.

Implementation approach: on every call to `GET /api/payments/status/:orderId`, if the order is `PENDING` and older than 60 seconds, the route auto-marks it `FAILED` before responding. This avoids a separate background process.

### Lesson Plan Generation Errors

| Condition | Response |
|---|---|
| Claude returns non-JSON | Re-parse attempt with lenient extraction; if still fails → `503 { error: 'AI returned invalid response', retryable: true }` |
| Claude API key missing | `503 { error: 'AI service not configured' }` |
| Request exceeds 28s | `504 { error: 'Generation timed out. Please try again.', retryable: true }` |
| Validation error | `400 { error: 'Validation failed', field: 'topic' | 'durationMins' }` |

### Frontend Error Handling

- All API calls in `web/src/lib/api.ts` throw `Error` on non-OK responses (existing pattern). New API wrappers follow the same pattern.
- Tier-gated pages check the user's tier on mount. If `TIER_INSUFFICIENT` or `TIER_EXPIRED` error codes are returned, they render `<UpgradePrompt />` instead of the gated content.
- 503/504 from the lesson plan route surfaces a retryable error banner; the teacher's input form is preserved in component state.

---

## Testing Strategy

### Unit Tests

The following pure functions have unit tests with concrete examples and edge cases:

- `TIER_RANK` comparison logic in `requireTier` — covering all 16 (userTier, minTier) combinations.
- Progress percentage calculation in `api/services/progress.js` — empty array, single attempt, multiple subjects, rounding edge cases.
- Lesson plan JSON extraction from Claude response — well-formed JSON, JSON embedded in prose, non-JSON fallback.
- Date formatting (`DD/MM/YYYY`) used in Student Hub and Parent Hub — valid dates, leap days, single-digit day/month padding.
- Tier expiry detection — timestamps exactly at boundary (now - 1ms, now, now + 1ms).

### Property-Based Tests

The project uses **[fast-check](https://github.com/dubzzz/fast-check)** for property-based testing (Node.js/TypeScript, actively maintained, no additional runtime dependencies beyond the test environment).

Each property test runs a **minimum of 100 iterations**. Each test is tagged with a comment referencing its design property.

**Test file:** `api/tests/properties/academy.properties.test.js`

Key properties to implement as PBT:

```
// Feature: getrij-academy, Property 1: New users default to FREE tier
// For any valid user registration data, academyTier === 'FREE' and academyTierExpiresAt === null

// Feature: getrij-academy, Property 2: Tier activation sets expiry exactly 30 days forward
// For any activation timestamp T, expiresAt equals T + 30*24*60*60*1000 ms

// Feature: getrij-academy, Property 3: Expired tiers treated as FREE
// For any academyTierExpiresAt in the past, effectiveTier() === 'FREE'

// Feature: getrij-academy, Property 6: Tier comparison is transitive
// For any (userTier, minTier), hasAccess iff TIER_RANK[user] >= TIER_RANK[min]

// Feature: getrij-academy, Property 7: Free resources bypass tier gating
// For any isFree=true resource and any authenticated user, access is always granted

// Feature: getrij-academy, Property 8: Lesson plan validation rejects out-of-bounds
// For any topic outside [1,150] chars or durationMins outside [20,120], returns 400

// Feature: getrij-academy, Property 10: Curriculum label length constraints
// For any strand name outside [1,100] or sub-strand outside [1,150], reject

// Feature: getrij-academy, Property 13: Progress percentage calculation
// For any set of attempt records, percentage === Math.round(sumScores/sumTotal*100)
```

Properties 4, 5, 9, 11, and 12 involve database writes and are covered by integration tests with 2–3 representative examples rather than property tests, since they have external dependencies (Prisma/DB).

### Integration Tests

- Subscription upgrade flow: mock M-Pesa STK push, simulate successful callback, verify tier and expiry updated.
- Content gate end-to-end: create user with each tier, attempt to access each tier level's route, verify correct 200/403 response.
- Strand uniqueness enforcement: create strand, attempt duplicate creation, verify 400.
- Parent link limit: create parent with 5 links, attempt 6th, verify 403.
- Progress report: insert known quiz attempts, call `/api/progress/:userId`, verify returned percentages match expected values.

### Frontend Testing

- `TierBadge` and `CurriculumLabel` components: snapshot tests verifying correct CSS classes and fallback text.
- `UpgradePrompt` (modal mode): example test verifying the modal renders with correct tier name and CTA link.
- `ProgressChart`: example test verifying bar widths correspond to percentage values.
- `/dashboard` redirect logic: example tests verifying STUDENT → `/student-hub`, TEACHER → `/teacher-hub`, PARENT → `/parent-hub`.

---

## Implementation Notes

### Prisma Migration Strategy

The new schema additions are **purely additive**:
- New models: `CurriculumStrand`, `CurriculumSubStrand`, `ResourcePack`, `ResourcePackItem`, `LessonPlan`, `ParentStudentLink`, Stage 3 placeholders.
- New optional fields on `User` (`academyTier DEFAULT FREE`, `academyTierExpiresAt`), `Resource` (`strandId?`, `subStrandId?`), `Quiz` (`strandId?`).
- New enum `AcademyTier`, new enum `PackType`, new enum `PackComponentType`.
- New field on `PricingPlan` (`academyTier AcademyTier?`).

No existing columns are dropped or renamed. The migration is safe to apply with zero downtime on Supabase (PostgreSQL).

### `api/index.js` Updates

Mount new route modules:
```js
app.use('/api/academy',       require('./routes/academy'));
app.use('/api/curriculum',    require('./routes/curriculum'));
app.use('/api/packs',         require('./routes/packs'));
app.use('/api/teacher',       require('./routes/teacher'));
app.use('/api/lesson-plans',  require('./routes/lessonPlans'));
app.use('/api/parent',        require('./routes/parent'));
app.use('/api/progress',      require('./routes/progress'));
```

### `/dashboard` Redirect Logic

The existing `/dashboard/page.tsx` redirects based on role after the `authApi.me()` call resolves:

```ts
if (user.role === 'STUDENT') router.replace('/student-hub');
else if (user.role === 'TEACHER') router.replace('/teacher-hub');
else if (user.role === 'PARENT') router.replace('/parent-hub');
// ADMIN and SUPER_ADMIN remain on /dashboard (existing behaviour)
```

### `web/src/lib/api.ts` Extensions

New type definitions to add:

```ts
export type AcademyTier = 'FREE' | 'BASIC' | 'TEACHER' | 'PREMIUM';

export type CurriculumStrand = {
  id: string; name: string; gradeSubjectId: string; isActive: boolean;
  subStrands?: CurriculumSubStrand[];
};

export type CurriculumSubStrand = {
  id: string; name: string; strandId: string; learningOutcome?: string; isActive: boolean;
};

export type ResourcePack = {
  id: string; title: string; packType: 'REVISION_PACK' | 'TEACHER_PACK';
  gradeSubjectId: string; gradeSubject?: GradeSubject;
  term: 1 | 2 | 3; minTier: AcademyTier; isActive: boolean;
  items?: ResourcePackItem[];
};

export type ResourcePackItem = {
  id: string; packId: string; resourceId: string;
  componentType: string; resource?: Resource;
};

export type LessonPlan = {
  id: string; teacherId: string; grade: string; subject: string;
  topic: string; durationMins: number; lastModifiedAt: string; createdAt: string;
  content: LessonPlanContent;
};

export type LessonPlanContent = {
  learningOutcomes: string[];
  introduction: string;
  mainActivities: string[];
  resources: string[];
  differentiation: string;
  assessment: string;
  reflection: string;
};

export type ProgressEntry = { subject: string; percentage: number; scored: number; total: number };
```

New API namespaces: `academyApi`, `curriculumApi`, `packsApi`, `teacherApi`, `lessonPlansApi`, `parentApi`, `progressApi` — each following the existing `request<T>()` wrapper pattern.

### Colour Palette Compliance

All new UI components and pages use only the existing CSS variables: `--green`, `--green-light`, `--green-dark`, `--gold`, `--gold-light`, `--black`, `--black-card`, `--black-border`, `--white`. No additional colours are introduced. Tier badge colour assignments:

| Tier | Border variable | Text variable |
|---|---|---|
| FREE | `--black-border` | `--white-muted` |
| BASIC | `--green` (with opacity) | `--green-light` |
| TEACHER | `--gold` (with opacity) | `--gold-light` |
| PREMIUM | gradient: green → gold | gradient text |

### Session Persistence for Grade/Subject Selection

The Student Hub stores the selected grade and subject in `sessionStorage` (not `localStorage`) so the selection persists for the browser session only, cleared when the tab closes — matching Requirement 3.9. Key: `getrij_student_filter`. Value: `{ grade: string, subject: string }`.

### AI Lesson Plan Prompt Design

The prompt sent to Claude 3.5 Sonnet instructs it to:
1. Act as a KICD-certified CBC curriculum expert.
2. Return **only** a JSON object (no preamble, no markdown code fences) with the seven required keys.
3. Align content to the specified grade, subject, and topic.
4. Keep learning outcomes concise (3–5 bullet points).
5. Make main activities practical and CBC competency-based.
6. Include differentiation strategies for diverse learners.

The response is parsed with `JSON.parse()`. If that throws, a regex extracts the first `{...}` block from the response text and attempts a second parse. If both fail, the route returns `503`.

### Seed Data Extensions (`api/seed.js`)

The seed script is extended (not replaced) to add:

1. **AcademyTier PricingPlans** — four records (Free, Basic, Teacher, Premium) with the `academyTier` field set, using `upsert` on plan name to be idempotent.
2. **CurriculumStrands for English (Grade 7–9)** — ten strands per grade × 3 grades = 30 records, each linked to the correct `gradeSubjectId` for English. Strand names: Grammar, Reading-Intensive, Reading-Extensive, Writing, Listening & Speaking, Vocabulary, Literature-Poetry, Literature-Oral, Literature-Short Stories, Literature-Analysis.
3. CurriculumSubStrand records are not seeded automatically — Admins add them via the admin panel per Requirement 7.7.
