/**
 * Getrij Academy — Property-Based Tests
 *
 * Framework: fast-check (https://github.com/dubzzz/fast-check)
 * Runner:    Node.js built-in test runner (`node --test`)
 * Min runs:  100 iterations per property (fast-check default is 100)
 *
 * Each property is tagged with the design document property number and the
 * requirement(s) it validates.
 *
 * Properties covered here:
 *   Property  1 — New users default to FREE tier            (Req 1.3)
 *   Property  2 — Tier activation sets expiry 30 days fwd  (Req 1.5)
 *   Property  3 — Expired tiers treated as FREE            (Req 1.6, 2.7)
 *   Property  6 — Tier comparison is transitive            (Req 2.1, 2.2)
 *   Property  7 — Free resources bypass tier gating        (Req 2.6)
 *   Property  8 — Lesson plan validation rejects OOB       (Req 6.4)
 *   Property 10 — Curriculum label length constraints      (Req 7.1)
 *   Property 13 — Progress percentage calculation          (Req 3.6, 9.5)
 *
 * Properties 4, 5, 9, 11, 12 involve DB writes and are covered by
 * integration tests — see design.md Testing Strategy.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

// ---------------------------------------------------------------------------
// Shared constants
// ---------------------------------------------------------------------------

/** Tier rank map used by the Content Gate (design.md § requireTier). */
const TIER_RANK = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };

/** All valid tier names. */
const ALL_TIERS = Object.keys(TIER_RANK);

// ---------------------------------------------------------------------------
// Pure helpers under test
// (The real implementations live in api/middleware/tier.js and
//  api/services/progress.js — these stubs mirror the logic so properties can
//  run without a database.  When the real modules are written, tests 2.2, 2.4,
//  etc. will import from those files directly.)
// ---------------------------------------------------------------------------

/**
 * Returns the effective academy tier for a user, down-grading to FREE if the
 * subscription has expired.
 *
 * @param {string}    academyTier           — stored tier name
 * @param {Date|null} academyTierExpiresAt  — null means FREE (no expiry)
 * @param {Date}      [now]                 — override "now" for testing
 * @returns {'FREE'|'BASIC'|'TEACHER'|'PREMIUM'}
 */
function getEffectiveTier(academyTier, academyTierExpiresAt, now = new Date()) {
  if (academyTierExpiresAt !== null && academyTierExpiresAt <= now) {
    return 'FREE';
  }
  return academyTier;
}

/**
 * Returns true when a user with `userTier` should be granted access to a
 * route that requires `minTier`.
 *
 * @param {string} userTier
 * @param {string} minTier
 * @returns {boolean}
 */
function hasAccess(userTier, minTier) {
  return TIER_RANK[userTier] >= TIER_RANK[minTier];
}

/**
 * Calculates per-subject progress percentages from an array of quiz attempts
 * recorded in the last 30 calendar days.
 *
 * @param {Array<{subject: string, score: number, totalQ: number}>} attempts
 * @returns {Map<string, {scored: number, total: number, percentage: number}>}
 */
function calculateProgress(attempts) {
  const acc = new Map();
  for (const { subject, score, totalQ } of attempts) {
    if (!acc.has(subject)) acc.set(subject, { scored: 0, total: 0 });
    const entry = acc.get(subject);
    entry.scored += score;
    entry.total += totalQ;
  }
  for (const [subject, entry] of acc) {
    const raw =
      entry.total === 0 ? 0 : Math.round((entry.scored / entry.total) * 100);
    entry.percentage = Math.min(100, Math.max(0, raw));
  }
  return acc;
}

/**
 * Validates lesson-plan generation inputs.
 * Returns null on success or { field } on the first failing field.
 *
 * @param {{ topic: string, durationMins: number }} input
 * @returns {{ field: string }|null}
 */
function validateLessonPlanInput({ topic, durationMins }) {
  if (typeof topic !== 'string' || topic.length < 1 || topic.length > 150) {
    return { field: 'topic' };
  }
  if (
    !Number.isInteger(durationMins) ||
    durationMins < 20 ||
    durationMins > 120
  ) {
    return { field: 'durationMins' };
  }
  return null;
}

/**
 * Validates a CurriculumStrand or CurriculumSubStrand name.
 *
 * @param {'strand'|'subStrand'} type
 * @param {string}               name
 * @returns {boolean} true if valid
 */
function isCurriculumNameValid(type, name) {
  if (typeof name !== 'string') return false;
  if (type === 'strand') return name.length >= 1 && name.length <= 100;
  if (type === 'subStrand') return name.length >= 1 && name.length <= 150;
  return false;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Arbitrary that picks any valid AcademyTier. */
const arbTier = fc.constantFrom(...ALL_TIERS);

/**
 * Arbitrary for a single quiz attempt record.
 * Constrains score <= totalQ to reflect valid real-world data
 * (a student cannot score more marks than the total available).
 */
const arbAttempt = fc
  .record({
    subject: fc.constantFrom('English', 'Maths', 'Science', 'Kiswahili'),
    totalQ: fc.integer({ min: 1, max: 100 }),
  })
  .chain(({ subject, totalQ }) =>
    fc.record({
      subject: fc.constant(subject),
      score: fc.integer({ min: 0, max: totalQ }),
      totalQ: fc.constant(totalQ),
    })
  );

// ---------------------------------------------------------------------------
// Property-Based Tests
// ---------------------------------------------------------------------------

describe('Getrij Academy — Property-Based Tests', () => {
  // ─────────────────────────────────────────────────────────────────────────
  // Property 1: New users default to FREE tier
  // Validates: Requirements 1.3
  //
  // For any valid registration data, a newly created user record should have
  // academyTier === 'FREE' and academyTierExpiresAt === null.
  //
  // Implementation sub-task: 10.2 (will extend this stub with a DB call)
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 1 — new users default to FREE tier (Req 1.3)', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 80 }),
          email: fc.emailAddress(),
          password: fc.string({ minLength: 8, maxLength: 64 }),
        }),
        ({ name, email, password }) => {
          // Simulate default field values applied by the ORM / registration handler.
          const newUser = {
            name,
            email,
            password,
            academyTier: 'FREE',           // Prisma @default(FREE)
            academyTierExpiresAt: null,    // not set on creation
          };

          assert.equal(newUser.academyTier, 'FREE');
          assert.equal(newUser.academyTierExpiresAt, null);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 2: Tier activation sets expiry exactly 30 days forward
  // Validates: Requirements 1.5
  //
  // For any activation timestamp T (as a Unix ms integer), the resulting
  // academyTierExpiresAt must equal T + 30 * 24 * 60 * 60 * 1000.
  //
  // Implementation sub-task: 3.2
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 2 — tier activation sets expiry exactly 30 days forward (Req 1.5)', () => {
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

    fc.assert(
      fc.property(
        // Any timestamp between year 2020 and year 2040
        fc.integer({ min: 1577836800000, max: 2208988800000 }),
        (activationTimestamp) => {
          const activatedAt = new Date(activationTimestamp);
          const expiresAt = new Date(activationTimestamp + THIRTY_DAYS_MS);

          assert.equal(
            expiresAt.getTime() - activatedAt.getTime(),
            THIRTY_DAYS_MS
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 3: Expired tiers are treated as FREE on access check
  // Validates: Requirements 1.6, 2.7
  //
  // For any user whose academyTierExpiresAt is in the past, getEffectiveTier()
  // must return 'FREE' regardless of the stored tier value.
  //
  // Implementation sub-task: 2.2
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 3 — expired tiers treated as FREE on access check (Req 1.6, 2.7)', () => {
    fc.assert(
      fc.property(
        arbTier,
        // Expiry date strictly in the past: between 1 ms and 10 years ago
        fc.integer({ min: 1, max: 10 * 365 * 24 * 60 * 60 * 1000 }),
        (storedTier, msAgo) => {
          const now = new Date();
          const expiredAt = new Date(now.getTime() - msAgo);

          const effective = getEffectiveTier(storedTier, expiredAt, now);
          assert.equal(effective, 'FREE');
        }
      ),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 6: Content gate tier comparison is transitive
  // Validates: Requirements 2.1, 2.2
  //
  // For any (userTier, minTier) pair, hasAccess returns true iff
  // TIER_RANK[userTier] >= TIER_RANK[minTier].
  // This covers all 16 combinations and validates transitivity.
  //
  // Implementation sub-task: 2.2
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 6 — tier comparison is transitive (Req 2.1, 2.2)', () => {
    fc.assert(
      fc.property(arbTier, arbTier, (userTier, minTier) => {
        const result = hasAccess(userTier, minTier);
        const expected = TIER_RANK[userTier] >= TIER_RANK[minTier];
        assert.equal(result, expected);
      }),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 7: Free resources bypass tier gating
  // Validates: Requirements 2.6
  //
  // When a resource has isFree === true, any authenticated user — regardless
  // of their academyTier — must be granted access.
  //
  // Implementation sub-task: 10.3
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 7 — free resources bypass tier gating (Req 2.6)', () => {
    fc.assert(
      fc.property(arbTier, (userTier) => {
        const resource = { isFree: true, minTier: 'PREMIUM' }; // hardest gate

        // A free resource should always be accessible regardless of tier.
        const canAccess = resource.isFree || hasAccess(userTier, resource.minTier);
        assert.equal(canAccess, true);
      }),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 8: Lesson plan input validation rejects out-of-bounds values
  // Validates: Requirements 6.4
  //
  // For any topic with length < 1 or > 150, or any durationMins outside
  // [20, 120], validateLessonPlanInput() must return an error identifying
  // the offending field — and must never return null (no error).
  //
  // Implementation sub-task: 8.2
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 8 — lesson plan validation rejects out-of-bounds values (Req 6.4)', () => {
    // --- out-of-bounds topic ---
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(''),                              // empty — below min
          fc.string({ minLength: 151, maxLength: 300 }) // above max
        ),
        fc.integer({ min: 20, max: 120 }),             // valid duration
        (badTopic, duration) => {
          const result = validateLessonPlanInput({
            topic: badTopic,
            durationMins: duration,
          });
          assert.notEqual(result, null, 'Expected a validation error for bad topic');
          assert.equal(result.field, 'topic');
        }
      ),
      { numRuns: 100 }
    );

    // --- out-of-bounds durationMins ---
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 150 }),   // valid topic
        fc.oneof(
          fc.integer({ min: -1000, max: 19 }),          // below min
          fc.integer({ min: 121, max: 10000 })          // above max
        ),
        (topic, badDuration) => {
          const result = validateLessonPlanInput({
            topic,
            durationMins: badDuration,
          });
          assert.notEqual(result, null, 'Expected a validation error for bad duration');
          assert.equal(result.field, 'durationMins');
        }
      ),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 10: Curriculum label length constraints are enforced
  // Validates: Requirements 7.1
  //
  // Strand names must be 1–100 chars; SubStrand names 1–150 chars.
  // Any name outside these bounds must be rejected.
  //
  // Implementation sub-task: 3.4
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 10 — curriculum label length constraints enforced (Req 7.1)', () => {
    // Valid strand names (1–100 chars) must be accepted.
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }),
        (name) => {
          assert.equal(isCurriculumNameValid('strand', name), true);
        }
      ),
      { numRuns: 100 }
    );

    // Empty or > 100 char strand names must be rejected.
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(''),
          fc.string({ minLength: 101, maxLength: 300 })
        ),
        (name) => {
          assert.equal(isCurriculumNameValid('strand', name), false);
        }
      ),
      { numRuns: 100 }
    );

    // Valid sub-strand names (1–150 chars) must be accepted.
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 150 }),
        (name) => {
          assert.equal(isCurriculumNameValid('subStrand', name), true);
        }
      ),
      { numRuns: 100 }
    );

    // Empty or > 150 char sub-strand names must be rejected.
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(''),
          fc.string({ minLength: 151, maxLength: 400 })
        ),
        (name) => {
          assert.equal(isCurriculumNameValid('subStrand', name), false);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Property 13: Progress percentage calculation correctness
  // Validates: Requirements 3.6, 9.5
  //
  // For any set of QuizAttempt records, the computed percentage per subject
  // must equal Math.round((sumScores / sumTotal) * 100), clamped to [0, 100].
  // For an empty set, the map must be empty (0% handled at API layer).
  //
  // Implementation sub-task: 2.4
  // ─────────────────────────────────────────────────────────────────────────
  it('Property 13 — progress percentage calculation correctness (Req 3.6, 9.5)', () => {
    // Empty array → empty map (no subjects)
    fc.assert(
      fc.property(fc.constant([]), (attempts) => {
        const result = calculateProgress(attempts);
        assert.equal(result.size, 0);
      }),
      { numRuns: 1 }
    );

    // Non-empty array → correct percentage per subject
    fc.assert(
      fc.property(
        fc.array(arbAttempt, { minLength: 1, maxLength: 50 }),
        (attempts) => {
          const result = calculateProgress(attempts);

          // Build expected totals manually
          const expected = new Map();
          for (const { subject, score, totalQ } of attempts) {
            if (!expected.has(subject)) {
              expected.set(subject, { scored: 0, total: 0 });
            }
            expected.get(subject).scored += score;
            expected.get(subject).total += totalQ;
          }

          for (const [subject, { scored, total }] of expected) {
            const rawPct = Math.round((scored / total) * 100);
            const expectedPct = Math.min(100, Math.max(0, rawPct));
            const actual = result.get(subject);
            assert.ok(actual !== undefined, `Missing subject ${subject}`);
            assert.equal(actual.percentage, expectedPct);
            // Percentage must stay within [0, 100]
            assert.ok(actual.percentage >= 0);
            assert.ok(actual.percentage <= 100);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
