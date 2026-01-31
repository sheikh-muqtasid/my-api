const AuthService = require('../services/auth.service');

const roleMiddleware = (requiredPermission) => {
  return (req, res, next) => {
    try {
      const userRole = req.user.role;
      
      // Use the new checkPermission function
      const hasPermission = AuthService.checkPermission(userRole, requiredPermission);
      
      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions'
        });
      }
      
      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  };
};

module.exports = roleMiddleware;