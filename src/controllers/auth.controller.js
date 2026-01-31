const User = require('../models/User');
const AuthService = require('../services/auth.service');
const emailService = require('../services/email.service');
const { validators, validate } = require('../utils/validators');

const authController = {
 async login(req, res) {
  try {
    const { email, password } = req.body;
    const ip = req.ip;
    const userAgent = req.get('user-agent');

    const user = await AuthService.handleLoginAttempt(email, password, ip, userAgent);

    // Generate token
    const token = AuthService.generateToken(user._id);

    // Set token in HTTP-only cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000
    });

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    // 🚨 CRITICAL: Clear any existing cookies on failed login
    res.clearCookie('token');
    
    // Also clear other possible cookie names
    res.clearCookie('session');
    res.clearCookie('sessionId');
    
    res.status(401).json({
      success: false,
      message: error.message
    });
  }
},

  async logout(req, res) {
    try {
      // Clear token cookie
      res.clearCookie('token');
      
      // Log logout action
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'LOGOUT',
        userId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {}
      });

      res.json({
        success: true,
        message: 'Logout successful'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  },

  async setPassword(req, res) {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        return res.status(400).json({
          success: false,
          message: 'Token and password are required'
        });
      }

      // Find user by password set token
      const user = await User.findOne({
        passwordSetToken: token,
        passwordSetTokenExpires: { $gt: new Date() }
      });

      if (!user) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired token'
        });
      }

      // Set password
      user.password = password;
      user.passwordSetToken = null;
      user.passwordSetTokenExpires = null;
      await user.save();

      // Log password set action
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'USER_PASSWORD_SET',
        userId: user._id,
        details: {}
      });

      // Send notification email
      await emailService.sendPasswordChangedEmail(user.email, user.name);

      res.json({
        success: true,
        message: 'Password set successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  },

  async verifyPasswordToken(req, res) {
    try {
      const { token } = req.params;

      const user = await User.findOne({
        passwordSetToken: token,
        passwordSetTokenExpires: { $gt: new Date() }
      });

      if (!user) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired token'
        });
      }

      res.json({
        success: true,
        message: 'Token is valid',
        data: {
          email: user.email,
          name: user.name
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  },

  // NEW: Request password reset
  async requestPasswordReset(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required'
        });
      }

      // Find user by email
      const user = await User.findOne({ email: email.toLowerCase() });
      
      // Always return success even if user doesn't exist (security best practice)
      if (!user) {
        return res.json({
          success: true,
          message: 'If an account exists with this email, you will receive a password reset link'
        });
      }

      // Check if password is set
      if (!user.password) {
        return res.status(400).json({
          success: false,
          message: 'Please use the initial password setup link sent to your email'
        });
      }

      // Generate reset token
      const resetToken = AuthService.generatePasswordResetToken();
      const resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Save reset token to user
      user.passwordResetToken = resetToken;
      user.passwordResetTokenExpires = resetTokenExpires;
      await user.save();

      // Send reset email
      await emailService.sendPasswordResetEmail(user.email, resetToken, user.name);

      // Log reset request
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'PASSWORD_RESET_REQUESTED',
        userId: user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {}
      });

      res.json({
        success: true,
        message: 'Password reset link sent to your email',
        // For testing purposes, include token in response
        ...(process.env.NODE_ENV !== 'production' && { resetToken })
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  },

  // NEW: Reset password using token
  async resetPassword(req, res) {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        return res.status(400).json({
          success: false,
          message: 'Token and password are required'
        });
      }

      // Verify reset token
      const user = await AuthService.verifyPasswordResetToken(token);

      if (!user) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired reset token'
        });
      }

      // Update password
      user.password = password;
      user.passwordResetToken = null;
      user.passwordResetTokenExpires = null;
      user.loginAttempts = 0; // Reset login attempts
      user.isBlocked = false;
      user.blockUntil = null;
      await user.save();

      // Clear any existing reset tokens
      await AuthService.clearResetToken(user._id);

      // Log password reset
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'PASSWORD_RESET_COMPLETED',
        userId: user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {}
      });

      // Send notification email
      await emailService.sendPasswordChangedEmail(user.email, user.name);

      res.json({
        success: true,
        message: 'Password reset successfully'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  // NEW: Verify reset token
  async verifyResetToken(req, res) {
    try {
      const { token } = req.params;

      const user = await AuthService.verifyPasswordResetToken(token);

      res.json({
        success: true,
        message: 'Reset token is valid',
        data: {
          email: user.email,
          name: user.name
        }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  },

  // NEW: Change password (authenticated user)
  async changePassword(req, res) {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = req.user;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password and new password are required'
        });
      }

      // Verify current password
      const isPasswordValid = await user.comparePassword(currentPassword);
      if (!isPasswordValid) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }

      // Update password
      user.password = newPassword;
      await user.save();

      // Log password change
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'PASSWORD_CHANGED',
        userId: user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {}
      });

      // Send notification email
      await emailService.sendPasswordChangedEmail(user.email, user.name);

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
};

module.exports = authController;