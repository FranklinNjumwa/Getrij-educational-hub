const express = require('express');
const axios = require('axios');
const prisma = require('../lib/prisma');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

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

// ─── M-Pesa STK Push ─────────────────────────────────────────
router.post('/mpesa/stk-push', authenticate, async (req, res) => {
  try {
    const { phone, amount, resourceId, planId } = req.body;

    if (!phone || !amount) {
      return res.status(400).json({ message: 'Phone number and amount are required.' });
    }

    let formattedPhone = phone.replace(/\s/g, '');
    if (formattedPhone.startsWith('0')) formattedPhone = '254' + formattedPhone.slice(1);
    if (formattedPhone.startsWith('+')) formattedPhone = formattedPhone.slice(1);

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
        Amount: Math.ceil(amount),
        PartyA: formattedPhone,
        PartyB: process.env.MPESA_SHORTCODE,
        PhoneNumber: formattedPhone,
        CallBackURL: `${process.env.BACKEND_URL}/api/payments/mpesa/callback`,
        AccountReference: 'Getrij',
        TransactionDesc: resourceId ? 'Resource Purchase' : 'Subscription Payment',
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    // Create order and immediately link the checkoutRequestId
    const order = await prisma.order.create({
      data: {
        userId: req.user.id,
        resourceId: resourceId || null,
        planId: planId || null,
        amount: parseFloat(amount),
        currency: 'KES',
        paymentMethod: 'MPESA',
        paymentStatus: 'PENDING',
        checkoutRequestId: stkResponse.data.CheckoutRequestID,
      }
    });

    res.json({
      message: 'STK Push sent! Check your phone and enter your M-Pesa PIN.',
      checkoutRequestId: stkResponse.data.CheckoutRequestID,
      orderId: order.id,
    });
  } catch (error) {
    console.error('M-Pesa STK Push error:', error.response?.data || error.message);
    res.status(500).json({ message: 'M-Pesa payment initiation failed. Please try again.' });
  }
});

// ─── M-Pesa Callback ─────────────────────────────────────────
router.post('/mpesa/callback', async (req, res) => {
  try {
    const callbackData = req.body.Body?.stkCallback;
    if (!callbackData) return res.json({ message: 'OK' });

    const resultCode = callbackData.ResultCode;
    const checkoutRequestId = callbackData.CheckoutRequestID;

    if (resultCode === 0) {
      const metadata = callbackData.CallbackMetadata?.Item || [];
      const receipt = metadata.find(i => i.Name === 'MpesaReceiptNumber')?.Value;

      // Match by checkoutRequestId — safe and unique
      await prisma.order.updateMany({
        where: { checkoutRequestId, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'COMPLETED', mpesaReceipt: receipt }
      });
    } else {
      await prisma.order.updateMany({
        where: { checkoutRequestId, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' }
      });
    }

    res.json({ message: 'Callback received.' });
  } catch (error) {
    console.error('M-Pesa callback error:', error);
    res.json({ message: 'OK' });
  }
});

// ─── Check Payment Status ─────────────────────────────────────
router.get('/status/:orderId', authenticate, async (req, res) => {
  try {
    let order = await prisma.order.findUnique({
      where: { id: req.params.orderId },
      include: { resource: true, plan: true }
    });

    if (!order || order.userId !== req.user.id) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    // Auto-mark stale PENDING orders as FAILED (> 60 seconds old with no callback)
    if (order.paymentStatus === 'PENDING' && Date.now() - order.createdAt.getTime() > 60000) {
      order = await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'FAILED', mpesaReceipt: 'TIMED_OUT' },
        include: { resource: true, plan: true }
      });
    }

    res.json({ order });
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch order status.' });
  }
});

// ─── Get User Orders ──────────────────────────────────────────
router.get('/orders', authenticate, async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: { resource: true, plan: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch orders.' });
  }
});

// ─── Download resource (access-controlled) ───────────────────
router.get('/download/:resourceId', authenticate, async (req, res) => {
  try {
    const { resourceId } = req.params;

    const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
    if (!resource || !resource.isActive) {
      return res.status(404).json({ message: 'Resource not found.' });
    }

    // Free resources — always accessible
    if (resource.isFree) {
      await prisma.userDownload.upsert({
        where: { id: `${req.user.id}-${resourceId}` },
        update: { downloadedAt: new Date() },
        create: { userId: req.user.id, resourceId, downloadedAt: new Date() }
      }).catch(() => {}); // upsert may fail on non-existent unique — just log
      return res.json({ fileUrl: resource.fileUrl, fileName: resource.fileName });
    }

    // Check active subscription or academy tier
    const activeSub = await prisma.subscription.findFirst({
      where: {
        userId: req.user.id,
        status: 'ACTIVE',
        expiresAt: { gt: new Date() }
      }
    });
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const expired = user?.academyTierExpiresAt && user.academyTierExpiresAt < new Date();
    const paidAcademy = !expired && user && ['BASIC', 'TEACHER', 'PREMIUM'].includes(user.academyTier);
    if (activeSub || paidAcademy) {
      return res.json({ fileUrl: resource.fileUrl, fileName: resource.fileName });
    }

    // Check paid order for this resource
    const paidOrder = await prisma.order.findFirst({
      where: {
        userId: req.user.id,
        resourceId,
        paymentStatus: 'COMPLETED'
      }
    });

    if (!paidOrder) {
      return res.status(403).json({ message: 'Purchase this resource to download it.' });
    }

    // Log download
    await prisma.userDownload.create({
      data: { userId: req.user.id, resourceId, orderId: paidOrder.id }
    }).catch(() => {});

    res.json({ fileUrl: resource.fileUrl, fileName: resource.fileName });
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ message: 'Download failed.' });
  }
});

// ─── Get User Subscriptions ───────────────────────────────────
router.get('/subscriptions', authenticate, async (req, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({
      where: {
        userId: req.user.id,
        status: 'ACTIVE',
        expiresAt: { gt: new Date() }
      },
      include: { plan: true },
      orderBy: { startsAt: 'desc' }
    });
    res.json({ subscriptions });
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch subscriptions.' });
  }
});

module.exports = router;
