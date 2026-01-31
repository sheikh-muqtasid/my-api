const { validators } = require('../utils/validators');
const fs = require('fs').promises;

const validateUpload = (schema) => {
  return async (req, res, next) => {
    try {
      // Validate request body (after multer has parsed it)
      const { error, value } = schema.validate(req.body);
      
      if (error) {
        // Clean up uploaded files if validation fails
        if (req.file) {
          await fs.unlink(req.file.path).catch(console.error);
        }
        if (req.files) {
          for (const file of req.files) {
            await fs.unlink(file.path).catch(console.error);
          }
        }
        
        return res.status(400).json({
          success: false,
          message: error.details[0].message,
          field: error.details[0].path[0]
        });
      }
      
      // Attach validated data to request
      req.validatedData = value;
      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Validation error'
      });
    }
  };
};

module.exports = validateUpload;