const AuditLog = require('../models/AuditLog');

const auditController = {
  async getAuditLogs(req, res) {
    try {
      const { 
        action, 
        userId, 
        startDate, 
        endDate,
        page = 1, 
        limit = 50 
      } = req.query;

      const skip = (page - 1) * limit;
      
      // Build query
      const query = {};
      
      if (action) {
        query.action = action;
      }
      
      if (userId) {
        query.userId = userId;
      }
      
      // Filter by date range
      if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = new Date(startDate);
        if (endDate) query.timestamp.$lte = new Date(endDate);
      }

      const logs = await AuditLog.find(query)
        .populate('userId', 'name email role')
        .populate('documentId', 'title fileName')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await AuditLog.countDocuments(query);

      res.json({
        success: true,
        data: logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
};

module.exports = auditController;