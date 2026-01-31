const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { validators, validate } = require('../utils/validators');
const authMiddleware = require('../middleware/auth.middleware');

// Public routes
router.post('/login', validate(validators.login), authController.login);
router.post('/set-password', validate(validators.setPassword), authController.setPassword);
router.get('/verify-token/:token', authController.verifyPasswordToken);

// NEW: Password reset routes (public)
router.post('/request-reset', 
  validate(validators.requestPasswordReset), 
  authController.requestPasswordReset
);
router.post('/reset-password', 
  validate(validators.resetPassword), 
  authController.resetPassword
);
router.get('/verify-reset-token/:token', authController.verifyResetToken);

// Protected routes
router.post('/logout', authMiddleware, authController.logout);
router.post('/change-password', 
  authMiddleware,
  validate(validators.changePassword),
  authController.changePassword
);

module.exports = router;