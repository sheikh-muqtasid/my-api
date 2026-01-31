const mongoose = require('mongoose');

const documentVersionSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true
  },
  versionNumber: {
    type: Number,
    required: true
  },
  content: {
    type: String,
    required: true // This could be file path or text content
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

documentVersionSchema.index({ documentId: 1, versionNumber: -1 });

module.exports = mongoose.model('DocumentVersion', documentVersionSchema);