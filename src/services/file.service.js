const fs = require('fs').promises;
const path = require('path');
const logger = require('../utils/logger');

class FileService {
  static async saveFile(fileBuffer, filename, userId) {
    try {
      // Create user-specific directory
      const userDir = path.join('uploads/documents', userId.toString());
      await fs.mkdir(userDir, { recursive: true });

      // Create unique filename
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(filename);
      const baseName = path.parse(filename).name.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      const uniqueFilename = `${baseName}-${uniqueSuffix}${ext}`;
      const filePath = path.join(userDir, uniqueFilename);

      // Save file
      await fs.writeFile(filePath, fileBuffer);

      return {
        filename: uniqueFilename,
        originalName: filename,
        path: filePath,
        size: fileBuffer.length
      };
    } catch (error) {
      logger.error('Error saving file:', error);
      throw new Error('Failed to save file');
    }
  }

  static async deleteFile(filePath) {
    try {
      await fs.unlink(filePath);
      logger.info(`File deleted: ${filePath}`);
      return true;
    } catch (error) {
      logger.error(`Error deleting file ${filePath}:`, error);
      return false;
    }
  }

  static async getFileStats(filePath) {
    try {
      const stats = await fs.stat(filePath);
      return {
        exists: true,
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime
      };
    } catch (error) {
      return { exists: false };
    }
  }

  static async cleanupOldFiles(days = 30) {
    try {
      const uploadDir = 'uploads/documents';
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      const files = await this.getAllFiles(uploadDir);
      let deletedCount = 0;

      for (const file of files) {
        const stats = await fs.stat(file.path);
        if (stats.mtime < cutoffDate) {
          await fs.unlink(file.path);
          deletedCount++;
        }
      }

      logger.info(`Cleaned up ${deletedCount} old files`);
      return deletedCount;
    } catch (error) {
      logger.error('Error cleaning up old files:', error);
      return 0;
    }
  }

  static async getAllFiles(dir, fileList = []) {
    const files = await fs.readdir(dir);
    
    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = await fs.stat(filePath);
      
      if (stat.isDirectory()) {
        fileList = await this.getAllFiles(filePath, fileList);
      } else {
        fileList.push({
          path: filePath,
          size: stat.size,
          modified: stat.mtime
        });
      }
    }
    
    return fileList;
  }

  static getFileType(mimetype) {
    const typeMap = {
      'application/pdf': 'pdf',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
      'text/plain': 'txt',
      'application/vnd.ms-excel': 'xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
      'application/vnd.ms-powerpoint': 'ppt',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif'
    };
    
    return typeMap[mimetype] || 'unknown';
  }

  static isValidFileType(mimetype) {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/jpeg',
      'image/png',
      'image/gif'
    ];
    
    return allowedTypes.includes(mimetype);
  }
}

module.exports = FileService;