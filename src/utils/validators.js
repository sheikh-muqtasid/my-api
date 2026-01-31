const Joi = require('joi');

const validators = {
  // Document upload validator
  documentUpload: Joi.object({
    title: Joi.string().required().min(1).max(200).trim()
      .messages({
        'string.empty': 'Title is required',
        'string.min': 'Title must be at least 1 character',
        'string.max': 'Title cannot exceed 200 characters',
        'any.required': 'Title is required'
      }),
    description: Joi.string().required().min(1).max(1000).trim()
      .messages({
        'string.empty': 'Description is required',
        'string.min': 'Description must be at least 1 character',
        'string.max': 'Description cannot exceed 1000 characters',
        'any.required': 'Description is required'
      }),
    fileType: Joi.string().valid(
      'pdf', 'doc', 'docx', 'txt', 
      'xls', 'xlsx', 'ppt', 'pptx',
      'jpg', 'jpeg', 'png', 'gif'
    ).optional().messages({
      'any.only': 'Invalid file type. Allowed types: PDF, DOC, DOCX, TXT, XLS, XLSX, PPT, PPTX, JPG, PNG, GIF'
    })
  }),

  // Document update validator
  documentUpdate: Joi.object({
    title: Joi.string().min(1).max(200).trim()
      .messages({
        'string.min': 'Title must be at least 1 character',
        'string.max': 'Title cannot exceed 200 characters'
      }),
    description: Joi.string().min(1).max(1000).trim()
      .messages({
        'string.min': 'Description must be at least 1 character',
        'string.max': 'Description cannot exceed 1000 characters'
      })
  }),

  // Multi-document upload validator
  multiDocumentUpload: Joi.object({
    documents: Joi.array().items(
      Joi.object({
        title: Joi.string().required().min(1).max(200).trim(),
        description: Joi.string().required().min(1).max(1000).trim(),
        fileType: Joi.string().valid(
          'pdf', 'doc', 'docx', 'txt', 
          'xls', 'xlsx', 'ppt', 'pptx',
          'jpg', 'jpeg', 'png', 'gif'
        ).optional()
      })
    ).min(1).max(5).optional()
  }),

  // Search documents validator
  searchDocuments: Joi.object({
    search: Joi.string().optional(),
    fileType: Joi.string().optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    isActive: Joi.boolean().optional(),
    page: Joi.number().integer().min(1).default(1).optional(),
    limit: Joi.number().integer().min(1).max(100).default(10).optional()
  }),

  // Other validators remain...
  createUser: Joi.object({
    name: Joi.string().required().min(2).max(100),
    email: Joi.string().email().required(),
    role: Joi.string().valid('admin', 'docs_manager', 'staff', 'user').required()
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required().min(6)
  }),

  setPassword: Joi.object({
    token: Joi.string().required(),
    password: Joi.string().required().min(6)
  }),

  requestPasswordReset: Joi.object({
    email: Joi.string().email().required()
  }),

  resetPassword: Joi.object({
    token: Joi.string().required(),
    password: Joi.string().required().min(6)
  }),

  changePassword: Joi.object({
    currentPassword: Joi.string().required(),
    newPassword: Joi.string().required().min(6)
  })
};

// Regular validation middleware (for JSON requests)
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
        field: error.details[0].path[0]
      });
    }
    req.validatedData = value;
    next();
  };
};

module.exports = { validators, validate };