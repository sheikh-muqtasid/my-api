const User = require('../models/User');
const AuthService = require('../services/auth.service');
const emailService = require('../services/email.service');
const { ROLES } = require('../config/constants');

const userController = {
  async createUser(req, res) {
    try {
      const { name, email, role } = req.body;

      // Validate role
      if (!Object.values(ROLES).includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role specified'
        });
      }

      // Check if user already exists
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'User with this email already exists'
        });
      }

      // Generate password set token
      const passwordSetToken = AuthService.generatePasswordSetToken();
      const passwordSetTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      // Create user
      const user = await User.create({
        name,
        email: email.toLowerCase(),
        role,
        passwordSetToken,
        passwordSetTokenExpires
      });

      // Send password setup email
      await emailService.sendPasswordSetupEmail(email, passwordSetToken, name);

      // Log user creation
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        action: 'USER_CREATED',
        userId: req.user._id,
        details: {
          createdUserId: user._id,
          createdUserEmail: user.email,
          role: user.role
        }
      });

      res.status(201).json({
        success: true,
        message: 'User created successfully. Password setup email sent.',
        data: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  },

  async getUsers(req, res) {
    try {
      const users = await User.find()
        .select('-password -passwordSetToken -passwordSetTokenExpires')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: users
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  },

  async getCurrentUser(req, res) {
    try {
      const user = await User.findById(req.user._id)
        .select('-password -passwordSetToken -passwordSetTokenExpires');

      res.json({
        success: true,
        data: user
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
};

module.exports = userController;