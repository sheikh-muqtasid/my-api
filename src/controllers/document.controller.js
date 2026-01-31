const Document = require('../models/Document');
const DocumentVersion = require('../models/DocumentVersion');
const AuditLog = require('../models/AuditLog');
const path = require('path');
const fs = require('fs').promises;
const logger = require('../utils/logger');

class DocumentController {
  // Single file upload
  async uploadDocument(req, res) {
    try {
      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded. Please select a file.'
        });
      }

      const { title, description, fileType: requestedFileType } = req.validatedData;
      const file = req.file;

      // Determine file type
      const fileExtension = path.extname(file.originalname).toLowerCase().slice(1);
      const mimeType = file.mimetype.split('/')[1];
      const actualFileType = fileExtension || mimeType || 'unknown';
      const finalFileType = requestedFileType || actualFileType;

      // Validate file type if specified
      if (requestedFileType && requestedFileType !== actualFileType) {
        logger.warn(`File type mismatch for user ${req.user._id}: requested ${requestedFileType}, got ${actualFileType}`);
        // Continue with actual type
      }

      // Create document
      const document = await Document.create({
        title: title.trim(),
        description: description.trim(),
        fileName: file.originalname,
        fileType: finalFileType,
        filePath: file.path,
        fileSize: file.size,
        uploadedBy: req.user._id,
        currentVersion: 1
      });

      // Create initial version
      await DocumentVersion.create({
        documentId: document._id,
        versionNumber: 1,
        content: file.path,
        updatedBy: req.user._id
      });

      // Log action
      await AuditLog.create({
        action: 'DOCUMENT_UPLOADED',
        documentId: document._id,
        userId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {
          fileName: file.originalname,
          fileType: finalFileType,
          fileSize: file.size,
          title: title.trim()
        }
      });

      logger.info(`Document uploaded: ${document._id} by user ${req.user._id}`);

      res.status(201).json({
        success: true,
        message: 'Document uploaded successfully',
        data: {
          ...document.toObject(),
          downloadUrl: `/api/documents/${document._id}/download`,
          previewUrl: `/uploads/${path.relative('uploads', file.path)}`
        }
      });

    } catch (error) {
      logger.error(`Upload error for user ${req.user._id}:`, error);
      
      // Clean up uploaded file on error
      if (req.file && req.file.path) {
        await fs.unlink(req.file.path).catch(err => 
          logger.error('Failed to cleanup file:', err)
        );
      }
      
      // Handle duplicate key errors
      if (error.code === 11000) {
        return res.status(400).json({
          success: false,
          message: 'A document with similar title already exists'
        });
      }
      
      res.status(500).json({
        success: false,
        message: process.env.NODE_ENV === 'production' 
          ? 'Failed to upload document' 
          : error.message
      });
    }
  }

  // Multi-file upload
  async uploadMultipleDocuments(req, res) {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No files uploaded'
        });
      }

      const files = req.files;
      const documentsData = req.validatedData.documents || [];
      const uploadedDocuments = [];
      const errors = [];

      for (let i = 0; i < files.length; i++) {
        try {
          const file = files[i];
          const docData = documentsData[i] || {
            title: `Document ${i + 1}`,
            description: 'No description provided'
          };

          const fileExtension = path.extname(file.originalname).toLowerCase().slice(1);
          
          const document = await Document.create({
            title: docData.title.trim(),
            description: docData.description.trim(),
            fileName: file.originalname,
            fileType: fileExtension,
            filePath: file.path,
            fileSize: file.size,
            uploadedBy: req.user._id,
            currentVersion: 1
          });

          await DocumentVersion.create({
            documentId: document._id,
            versionNumber: 1,
            content: file.path,
            updatedBy: req.user._id
          });

          await AuditLog.create({
            action: 'DOCUMENT_UPLOADED',
            documentId: document._id,
            userId: req.user._id,
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
            details: {
              fileName: file.originalname,
              fileType: fileExtension,
              fileSize: file.size
            }
          });

          uploadedDocuments.push(document);

        } catch (error) {
          errors.push({
            file: files[i].originalname,
            error: error.message
          });
          // Clean up this file
          await fs.unlink(files[i].path).catch(console.error);
        }
      }

      if (uploadedDocuments.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No documents were uploaded successfully',
          errors: errors
        });
      }

      res.status(201).json({
        success: true,
        message: `${uploadedDocuments.length} of ${files.length} document(s) uploaded successfully`,
        data: uploadedDocuments,
        ...(errors.length > 0 && { errors: errors })
      });

    } catch (error) {
      logger.error(`Multi-upload error for user ${req.user._id}:`, error);
      
      // Clean up all files on error
      if (req.files) {
        for (const file of req.files) {
          await fs.unlink(file.path).catch(console.error);
        }
      }
      
      res.status(500).json({
        success: false,
        message: 'Failed to upload documents'
      });
    }
  }

  // Update document
  async updateDocument(req, res) {
    try {
      const { id } = req.params;
      const { title, description } = req.validatedData;
      const file = req.file;

      // Find document
      const document = await Document.findById(id);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Check permissions (user can only update their own documents unless admin/manager)
      if (req.user.role === 'staff' && document.uploadedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only update documents you uploaded'
        });
      }

      // Update document
      const updates = {
        title: title || document.title,
        description: description || document.description,
        currentVersion: document.currentVersion + 1,
        updatedAt: new Date()
      };

      if (file) {
        // Delete old file
        try {
          await fs.unlink(document.filePath);
        } catch (error) {
          logger.warn(`Failed to delete old file: ${error.message}`);
        }

        updates.fileName = file.originalname;
        updates.fileType = path.extname(file.originalname).slice(1);
        updates.filePath = file.path;
        updates.fileSize = file.size;
      }

      const updatedDocument = await Document.findByIdAndUpdate(id, updates, { new: true });

      // Create new version
      await DocumentVersion.create({
        documentId: updatedDocument._id,
        versionNumber: updatedDocument.currentVersion,
        content: updatedDocument.filePath,
        updatedBy: req.user._id
      });

      // Log action
      await AuditLog.create({
        action: 'DOCUMENT_UPDATED',
        documentId: updatedDocument._id,
        userId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {
          version: updatedDocument.currentVersion,
          fileName: updatedDocument.fileName,
          changes: { title: !!title, description: !!description, file: !!file }
        }
      });

      logger.info(`Document updated: ${id} by user ${req.user._id}`);

      res.json({
        success: true,
        message: 'Document updated successfully',
        data: updatedDocument
      });

    } catch (error) {
      logger.error(`Update error for document ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        message: 'Failed to update document'
      });
    }
  }

  // Delete document (soft delete)
  async deleteDocument(req, res) {
    try {
      const { id } = req.params;

      // Find document
      const document = await Document.findById(id);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Check permissions (user can only delete their own documents unless admin/manager)
      if (req.user.role === 'staff' && document.uploadedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only delete documents you uploaded'
        });
      }

      // Soft delete
      document.isActive = false;
      document.updatedAt = new Date();
      await document.save();

      // Log action
      await AuditLog.create({
        action: 'DOCUMENT_DELETED',
        documentId: document._id,
        userId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {}
      });

      logger.info(`Document soft-deleted: ${id} by user ${req.user._id}`);

      res.json({
        success: true,
        message: 'Document deleted successfully'
      });

    } catch (error) {
      logger.error(`Delete error for document ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete document'
      });
    }
  }

  // Get documents with filters
  async getDocuments(req, res) {
    try {
      const { 
        search, 
        fileType, 
        startDate, 
        endDate, 
        isActive,
        page = 1, 
        limit = 10 
      } = req.query;

      const skip = (page - 1) * limit;
      
      // Build query
      const query = {};
      
      // Role-based filtering
      if (req.user.role === 'user') {
        query.isActive = true;
      } else if (isActive !== undefined) {
        query.isActive = isActive === 'true';
      }
      
      // Search by title or description
      if (search) {
        query.$or = [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } }
        ];
      }
      
      // Filter by file type
      if (fileType) {
        query.fileType = fileType;
      }
      
      // Filter by date range
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      // Filter by user if not admin/docs_manager
      if (req.user.role === 'staff') {
        query.uploadedBy = req.user._id;
      }

      const documents = await Document.find(query)
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const total = await Document.countDocuments(query);

      // Log view action (for admin tracking)
      if (req.user.role === 'admin' || req.user.role === 'docs_manager') {
        await AuditLog.create({
          action: 'DOCUMENT_VIEWED',
          userId: req.user._id,
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          details: { query: req.query, count: documents.length }
        });
      }

      res.json({
        success: true,
        data: documents,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      });

    } catch (error) {
      logger.error(`Get documents error:`, error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch documents'
      });
    }
  }

  // Get document by ID
  async getDocumentById(req, res) {
    try {
      const { id } = req.params;

      const document = await Document.findById(id)
        .populate('uploadedBy', 'name email');

      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Check permissions
      if (!document.isActive && req.user.role === 'user') {
        return res.status(403).json({
          success: false,
          message: 'This document is no longer available'
        });
      }

      if (req.user.role === 'staff' && document.uploadedBy._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only view documents you uploaded'
        });
      }

      // Get document versions
      const versions = await DocumentVersion.find({ documentId: id })
        .populate('updatedBy', 'name email')
        .sort({ versionNumber: -1 })
        .limit(10);

      // Log view action for sensitive documents
      if (document.isActive === false || req.user.role === 'admin') {
        await AuditLog.create({
          action: 'DOCUMENT_VIEWED',
          documentId: document._id,
          userId: req.user._id,
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          details: {}
        });
      }

      res.json({
        success: true,
        data: {
          document,
          versions,
          downloadUrl: `/api/documents/${id}/download`,
          previewUrl: document.isActive ? `/uploads/${path.relative('uploads', document.filePath)}` : null
        }
      });

    } catch (error) {
      logger.error(`Get document error for ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch document'
      });
    }
  }

  // Download document
  async downloadDocument(req, res) {
    try {
      const { id } = req.params;

      const document = await Document.findById(id);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Document not found'
        });
      }

      // Check permissions
      if (!document.isActive && req.user.role === 'user') {
        return res.status(403).json({
          success: false,
          message: 'This document is no longer available'
        });
      }

      if (req.user.role === 'staff' && document.uploadedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only download documents you uploaded'
        });
      }

      // Check if file exists
      try {
        await fs.access(document.filePath);
      } catch (error) {
        logger.error(`File not found: ${document.filePath}`);
        return res.status(404).json({
          success: false,
          message: 'File not found on server'
        });
      }

      // Log download
      await AuditLog.create({
        action: 'DOCUMENT_DOWNLOADED',
        documentId: document._id,
        userId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        details: {
          fileName: document.fileName,
          fileSize: document.fileSize
        }
      });

      // Set headers for download
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${document.fileName}"`);
      res.setHeader('Content-Length', document.fileSize);
      res.setHeader('Cache-Control', 'no-cache');

      // Stream file
      const fileStream = fs.createReadStream(document.filePath);
      fileStream.pipe(res);

      fileStream.on('error', (error) => {
        logger.error(`File stream error for ${document.filePath}:`, error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Error streaming file'
          });
        }
      });

    } catch (error) {
      logger.error(`Download error for document ${req.params.id}:`, error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Failed to download document'
        });
      }
    }
  }
}

module.exports = new DocumentController();