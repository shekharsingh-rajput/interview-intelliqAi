const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendPasswordResetOtp, getMailThroughputStats, verifyMailConnection } = require('../utils/mailer');

const router = express.Router();

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_OTP_ATTEMPTS = 5;

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again in 15 minutes.'
  }
});

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function safeCompareHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

// POST /api/auth/register
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 50 }),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({ name, email, password });
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        stats: user.stats,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Server error during registration' });
  }
});

// POST /api/auth/login
router.post('/login', [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        stats: user.stats,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', passwordResetLimiter, [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email } = req.body;
    const user = await User.findOne({ email }).select('+resetPasswordLastSentAt');

    // Return generic success if user is not found to prevent email enumeration
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account exists for that email, a 6-digit reset OTP has been sent.'
      });
    }

    if (user.resetPasswordLastSentAt) {
      const elapsed = Date.now() - user.resetPasswordLastSentAt.getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${waitSeconds}s before requesting another OTP.`
        });
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetPasswordOtpHash = hashOtp(otp);
    user.resetPasswordOtpExpires = new Date(Date.now() + OTP_TTL_MS);
    user.resetPasswordOtpAttempts = 0;
    user.resetPasswordLastSentAt = new Date();
    await user.save({ validateBeforeSave: false });

    try {
      await sendPasswordResetOtp({
        to: user.email,
        name: user.name,
        otp,
        expiresMinutes: 10
      });
    } catch (mailError) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpires = undefined;
      user.resetPasswordOtpAttempts = 0;
      user.resetPasswordLastSentAt = undefined;
      await user.save({ validateBeforeSave: false });

      console.error('Reset OTP email error:', mailError);
      return res.status(502).json({
        success: false,
        message: 'Failed to send reset OTP email. Please try again shortly.'
      });
    }

    res.json({
      success: true,
      message: 'If an account exists for that email, a 6-digit reset OTP has been sent.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Server error while sending reset OTP' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', passwordResetLimiter, [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('otp').trim().matches(/^\d{6}$/).withMessage('Enter the 6-digit OTP sent to your email'),
  body('password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, otp, password } = req.body;
    const user = await User.findOne({ email }).select(
      '+password +resetPasswordOtpHash +resetPasswordOtpExpires +resetPasswordOtpAttempts'
    );

    if (!user || !user.resetPasswordOtpHash || !user.resetPasswordOtpExpires) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new reset code.'
      });
    }

    if (Date.now() > user.resetPasswordOtpExpires.getTime()) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpires = undefined;
      user.resetPasswordOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });
      return res.status(400).json({
        success: false,
        message: 'This OTP has expired. Please request a new one.'
      });
    }

    if ((user.resetPasswordOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Too many invalid OTP attempts. Please request a new reset code.'
      });
    }

    const incomingHash = hashOtp(otp);
    if (!safeCompareHex(incomingHash, user.resetPasswordOtpHash)) {
      user.resetPasswordOtpAttempts = (user.resetPasswordOtpAttempts || 0) + 1;
      if (user.resetPasswordOtpAttempts >= MAX_OTP_ATTEMPTS) {
        user.resetPasswordOtpHash = undefined;
        user.resetPasswordOtpExpires = undefined;
      }
      await user.save({ validateBeforeSave: false });

      return res.status(400).json({
        success: false,
        message: 'Incorrect OTP. Please double-check the 6-digit code.'
      });
    }

    user.password = password;
    user.resetPasswordOtpHash = undefined;
    user.resetPasswordOtpExpires = undefined;
    user.resetPasswordOtpAttempts = 0;
    user.resetPasswordLastSentAt = undefined;
    await user.save();

    res.json({
      success: true,
      message: 'Password reset successful. You can now sign in with your new password.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Server error while resetting password' });
  }
});

// GET /api/auth/mail-stats
router.get('/mail-stats', (req, res) => {
  res.json({
    success: true,
    mail: getMailThroughputStats()
  });
});

// GET /api/auth/mail-verify
router.get('/mail-verify', async (req, res) => {
  try {
    const result = await verifyMailConnection();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(502).json({
      success: false,
      code: error.code || null,
      message: error.message
    });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        stats: user.stats,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
