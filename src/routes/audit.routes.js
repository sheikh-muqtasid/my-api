const express = require('express');
const router = express.Router();
const auditController = require('../controllers/audit.controller');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');

// Admin only routes
router.use(authMiddleware);
router.use(roleMiddleware('view_audit_logs'));

router.get('/', auditController.getAuditLogs);

module.exports = router;