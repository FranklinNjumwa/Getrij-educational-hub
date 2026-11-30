const express = require('express');
const axios = require('axios');
const prisma = require('../lib/prisma');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Tier rank map — used to detect active paid tiers.
const TIER_RANK = {
  FREE: 0,
  BASIC: 1,
  TEACHER: 2,
  PREMIUM: 3,
};

// ─── M-Pesa Helper: Get OAuth Token ──────────────────────────
const getMpesaToken = async () => {
  const auth = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64');

  const response = await axios.get(
    'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
    { headers: { Authorization: `Basic ${auth}` } }
  );
  return response.data.access_token;
};

// ─── GET /api/academy/subscribe/my-tier ──────────────────────
// Returns the authenticated user's current academy tier and expiry.
router.get('/subscribe/my-tier', authenticate, async (req, res) => {
  try {
    const { academyTier, academyTierExpiresAt } = req.user;
    res.json({ academyTier, academyTierExpiresAt });
  } catch (error) {
    console.error('my-tier error:', error);
    res.status(500).json({ message: 'Could not fetch tier information.' });
  }
});

// ─── POST /api/academy/subscribe/upgrade ─────────────────────
// Body: { tierId: string (PricingPlan.id), phone: string }
// Initiates an M-Pesa STK Push to upgrade the user's academy tier.
router.post('/subscribe/upgrade', authenticate, async (req, res) => {
  try {
    const { tierId, phone } = req.body;

    if (!tierId || !phone) {
      return res.status(400).json({
        message: 'tierId and phone are required.',
        code: 'VALIDATION_ERROR',
      });
    }

    // 1. Find the PricingPlan and verify it has an academyTier
    const plan = await prisma.pricingPlan.findUnique({ where: { id: tierId } });
    if (!plan || !plan.isActive) {
      return res.status(404).json({
        message: 'Pricing plan not found.',
        code: 'PLAN_NOT_FOUND',
      });
    }
    if (!plan.academyTier) {
      return res.status(400).json({
        message: 'This plan is not linked to an academy tier.',
        code: 'PLAN_NOT_ACADEMY_TIER',
      });
    }

    // 2. Check user doesn't already have an active paid tier
    const { academyTier, academyTierExpiresAt, id: userId } = req.user;
    const now = new Date();
    const hasActivePaidTier =
      TIER_RANK[academyTier] > TIER_RANK['FREE'] &&
      academyTierExpiresAt !== null &&
      academyTierExpiresAt !== undefined &&
      new Date(academyTierExpiresAt) > now;

    if (hasActivePaidTier) {
      return res.status(409).json({
        message: 'You already have an active subscription. It must expire before upgrading.',
        code: 'ACTIVE_TIER_EXISTS',
        currentTier: academyTier,
        expiresAt: academyTierExpiresAt,
      });
    }

    // 3. Format phone number
    let formattedPhone = phone.replace(/\s/g, '');
    if (formattedPhone.startsWith('0')) formattedPhone = '254' + formattedPhone.slice(1);
    if (formattedPhone.startsWith('+')) formattedPhone = formattedPhone.slice(1);

    // 4. Create a PENDING order before triggering STK push
    const order = await prisma.order.create({
      data: {
        userId,
        planId: tierId,
        amount: plan.priceKes,
        currency: 'KES',
        paymentMethod: 'MPESA',
        paymentStatus: 'PENDING',
      },
    });

    // 5. Trigger M-Pesa STK Push
    const token = await getMpesaToken();

    const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14);
    const password = Buffer.from(
      `${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${timestamp}`
    ).toString('base64');

    const stkResponse = await axios.post(
      'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      {
        BusinessShortCode: process.env.MPESA_SHORTCODE,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.ceil(plan.priceKes),
        PartyA: formattedPhone,
        PartyB: process.env.MPESA_SHORTCODE,
        PhoneNumber: formattedPhone,
        CallBackURL: `${process.env.BACKEND_URL}/api/academy/subscribe/mpesa/callback`,
        AccountReference: 'Getrij Academy',
        TransactionDesc: `${plan.name} Subscription`,
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    // 6. Attach checkoutRequestId to the order
    const checkoutRequestId = stkResponse.data.CheckoutRequestID;
    await prisma.order.update({
      where: { id: order.id },
      data: { checkoutRequestId },
    });

    res.json({
      orderId: order.id,
      checkoutRequestId,
      message: 'STK Push sent! Check your phone and enter your M-Pesa PIN.',
    });
  } catch (error) {
    console.error('Academy upgrade error:', error.response?.data || error.message);
    res.status(500).json({ message: 'Subscription upgrade failed. Please try again.' });
  }
});

// ─── POST /api/academy/subscribe/mpesa/callback ──────────────
// Safaricom calls this endpoint after the STK Push completes.
// On success: marks order COMPLETED and upgrades user's academy tier.
// On failure: marks order FAILED, tier unchanged.
router.post('/subscribe/mpesa/callback', async (req, res) => {
  try {
    const callbackData = req.body.Body?.stkCallback;
    if (!callbackData) return res.json({ message: 'OK' });

    const resultCode = callbackData.ResultCode;
    const checkoutRequestId = callbackData.CheckoutRequestID;

    if (resultCode === 0) {
      // Payment succeeded — extract receipt number
      const metadata = callbackData.CallbackMetadata?.Item || [];
      const receipt = metadata.find((i) => i.Name === 'MpesaReceiptNumber')?.Value;

      // Find the matching PENDING order to get planId
      const order = await prisma.order.findFirst({
        where: { checkoutRequestId, paymentStatus: 'PENDING' },
        include: { plan: true },
      });

      if (order) {
        // Mark order as COMPLETED
        await prisma.order.update({
          where: { id: order.id },
          data: { paymentStatus: 'COMPLETED', mpesaReceipt: receipt || null },
        });

        // Upgrade the user's academy tier — expiry is exactly 30 days from now
        if (order.plan?.academyTier) {
          await prisma.user.update({
            where: { id: order.userId },
            data: {
              academyTier: order.plan.academyTier,
              academyTierExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
          });
        }
      }
    } else {
      // Payment failed — mark order as FAILED; do NOT touch user tier
      await prisma.order.updateMany({
        where: { checkoutRequestId, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' },
      });
    }

    res.json({ message: 'Callback received.' });
  } catch (error) {
    console.error('Academy M-Pesa callback error:', error);
    // Always respond 200 to Safaricom — never retry on our error
    res.json({ message: 'OK' });
  }
});

module.exports = router;
