const prisma = require('../lib/prisma');

/**
 * Tier rank map — higher number = higher tier.
 * Used for comparisons in requireTier and by consumers that import this module.
 */
const TIER_RANK = {
  FREE: 0,
  BASIC: 1,
  TEACHER: 2,
  PREMIUM: 3,
};

/**
 * requireTier(minTier) — Express middleware factory.
 *
 * Must be chained AFTER the `authenticate` middleware, which populates req.user.
 *
 * Behaviour:
 *  1. Reads req.user.academyTier and req.user.academyTierExpiresAt.
 *  2. If academyTierExpiresAt is non-null and in the past:
 *       - Resolves effective tier to 'FREE'.
 *       - Fires a background DB update to reset the stored tier (fire-and-forget).
 *  3. Compares TIER_RANK[effectiveTier] >= TIER_RANK[minTier].
 *       - Sufficient  → next()
 *       - Expired     → 403 TIER_EXPIRED
 *       - Insufficient → 403 TIER_INSUFFICIENT
 *  4. Any unexpected error during the check → 403 TIER_CHECK_FAILED (no tier mutation).
 *
 * @param {'FREE'|'BASIC'|'TEACHER'|'PREMIUM'} minTier - Minimum tier required.
 * @returns {import('express').RequestHandler}
 */
const requireTier = (minTier) => {
  return async (req, res, next) => {
    try {
      const { academyTier, academyTierExpiresAt, id: userId } = req.user;

      // Determine whether the stored tier has expired.
      const now = new Date();
      const isExpired =
        academyTierExpiresAt !== null &&
        academyTierExpiresAt !== undefined &&
        new Date(academyTierExpiresAt) < now;

      let effectiveTier = academyTier;
      let wasExpiredPaidTier = false;

      if (isExpired) {
        wasExpiredPaidTier = academyTier !== 'FREE'; // track if tier was actually paid
        effectiveTier = 'FREE';

        // Fire-and-forget: reset the stored tier in the DB without blocking the response.
        prisma.user
          .update({
            where: { id: userId },
            data: { academyTier: 'FREE', academyTierExpiresAt: null },
          })
          .catch(() => {});
      }

      // Check if the effective tier meets the requirement.
      if (TIER_RANK[effectiveTier] >= TIER_RANK[minTier]) {
        return next();
      }

      // 403 — determine the right error code.
      if (isExpired && wasExpiredPaidTier) {
        return res.status(403).json({
          message: 'Your subscription has expired. Please renew to continue.',
          code: 'TIER_EXPIRED',
          requiredTier: minTier,
          currentTier: 'FREE',
          upgradePath: '/pricing',
        });
      }

      return res.status(403).json({
        message: `This feature requires a ${minTier} subscription.`,
        code: 'TIER_INSUFFICIENT',
        requiredTier: minTier,
        currentTier: effectiveTier,
        upgradePath: '/pricing',
      });
    } catch (err) {
      // DB or unexpected error — deny access but do not modify stored tier.
      return res.status(403).json({
        message: 'Access could not be verified. Please try again.',
        code: 'TIER_CHECK_FAILED',
        upgradePath: '/pricing',
      });
    }
  };
};

module.exports = { requireTier, TIER_RANK };
