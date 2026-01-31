const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validators, validate } = require('../utils/validators');

// All user routes require authentication
router.use(authMiddleware);

// Get current user (all roles)
router.get('/me', userController.getCurrentUser);

// Admin only routes
router.post(
  '/',
  roleMiddleware('create_user'),
  validate(validators.createUser),
  userController.createUser
);

router.get(
  '/',
  roleMiddleware('view_users'),
  userController.getUsers
);

module.exports = router;