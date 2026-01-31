const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { MAX_LOGIN_ATTEMPTS, BLOCK_DURATION } = require('../config/constants');

class AuthService {

  
  static async handleLoginAttempt(email, password, ip, userAgent) {
  const user = await User.findOne({ email: email.toLowerCase() });
  
  // Always log login attempt
  await AuditLog.create({
    action: 'LOGIN_ATTEMPT_FAILED',
    userId: user?._id || null,
    ipAddress: ip,
    userAgent,
    details: { email }
  });

  if (!user) {
    throw new Error('Invalid credentials');
  }

  // Check if user is currently blocked
  if (user.isCurrentlyBlocked()) {
    await AuditLog.create({
      action: 'ACCOUNT_BLOCKED',
      userId: user._id,
      ipAddress: ip,
      userAgent,
      details: { reason: 'Maximum login attempts exceeded' }
    });
    
    throw new Error('Account is temporarily blocked. Try again later.');
  }

  // Check password
  const isPasswordValid = await user.comparePassword(password);
  
  if (!isPasswordValid) {
    // Increment login attempts
    user.loginAttempts += 1;
    
    // Block user if max attempts reached
    if (user.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
      user.isBlocked = true;
      user.blockUntil = new Date(Date.now() + BLOCK_DURATION);
      
      await AuditLog.create({
        action: 'ACCOUNT_BLOCKED',
        userId: user._id,
        ipAddress: ip,
        userAgent,
        details: { reason: 'Maximum login attempts exceeded' }
      });
    }
    
    await user.save();
    throw new Error('Invalid credentials');
  }

  // ✅ Reset login attempts ONLY on successful login
  user.resetLoginAttempts();
  await user.save();

  // Log successful login
  await AuditLog.create({
    action: 'LOGIN',
    userId: user._id,
    ipAddress: ip,
    userAgent,
    details: {}
  });

  return user; // Return user ONLY on success
}

  static generateToken(userId) {
    return jwt.sign(
      { userId },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );
  }

  static generatePasswordSetToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // NEW: Generate password reset token
  static generatePasswordResetToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // NEW: Verify reset token
  static async verifyPasswordResetToken(token) {
    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetTokenExpires: { $gt: new Date() }
    });

    if (!user) {
      throw new Error('Invalid or expired reset token');
    }

    return user;
  }

  static async clearResetToken(userId) {
    await User.findByIdAndUpdate(userId, {
      passwordResetToken: null,
      passwordResetTokenExpires: null
    });
  }

  // Add this function to check permissions
static checkPermission(userRole, requiredPermission) {
  const { ROLE_PERMISSIONS } = require('../config/constants');
  const userPermissions = ROLE_PERMISSIONS[userRole] || [];
  return userPermissions.includes(requiredPermission);
}
}

module.exports = AuthService;