const express = require('express');
const router = express.Router();
const documentController = require('../controllers/document.controller');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { uploadMiddleware, multiUploadMiddleware } = require('../middleware/upload.middleware');
const validateUpload = require('../middleware/validateUpload');
const { validators, validate } = require('../utils/validators');

// All document routes require authentication
router.use(authMiddleware);

// ========== SINGLE FILE UPLOAD ==========
router.post(
  '/upload',
  roleMiddleware('upload_document'), // 1. Check permissions
  uploadMiddleware,                   // 2. Parse form-data (multer)
  validateUpload(validators.documentUpload), // 3. Validate AFTER multer
  documentController.uploadDocument  // 4. Process upload
);

// ========== MULTI-FILE UPLOAD ==========
router.post(
  '/upload-multiple',
  roleMiddleware('upload_document'),
  multiUploadMiddleware,
  validateUpload(validators.multiDocumentUpload),
  documentController.uploadMultipleDocuments
);

// ========== GET UPLOAD STATISTICS ==========
router.get(
  '/upload/stats',
  roleMiddleware('upload_document'),
  async (req, res) => {
    try {
      const stats = await require('../models/Document').aggregate([
        {
          $group: {
            _id: '$uploadedBy',
            count: { $sum: 1 },
            totalSize: { $sum: '$fileSize' }
          }
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user'
          }
        },
        {
          $unwind: '$user'
        },
        {
          $project: {
            user: { name: 1, email: 1, role: 1 },
            count: 1,
            totalSize: 1
          }
        }
      ]);

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
);

// ========== UPDATE DOCUMENT ==========
router.put(
  '/:id',
  roleMiddleware('update_document'),
  uploadMiddleware, // Optional file upload for updates
  validateUpload(validators.documentUpdate), // Custom validation for form-data
  documentController.updateDocument
);

// ========== DELETE DOCUMENT ==========
router.delete(
  '/:id',
  roleMiddleware('delete_document'),
  documentController.deleteDocument
);

// ========== GET DOCUMENTS WITH FILTERS ==========
router.get(
  '/',
  (req, res, next) => {
    // Manual validation for query params
    const { error } = validators.searchDocuments.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message
      });
    }
    next();
  },
  documentController.getDocuments
);

// ========== GET DOCUMENT BY ID ==========
router.get(
  '/:id',
  roleMiddleware('view_document_by_id'),
  documentController.getDocumentById
);

// ========== DOWNLOAD DOCUMENT ==========
router.get(
  '/:id/download',
  roleMiddleware('view_document_by_id'),
  documentController.downloadDocument
);

// ========== GET DOCUMENT VERSIONS ==========
router.get(
  '/:id/versions',
  roleMiddleware('view_document_by_id'),
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const versions = await require('../models/DocumentVersion')
        .find({ documentId: id })
        .populate('updatedBy', 'name email')
        .sort({ versionNumber: -1 });

      res.json({
        success: true,
        data: versions
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
);

module.exports = router;