module.exports = {
  ROLES: {
    ADMIN: 'admin',
    DOCS_MANAGER: 'docs_manager',
    STAFF: 'staff',
    USER: 'user'
  },
  
  PERMISSIONS: {
    CREATE_USER: 'create_user',
    VIEW_USERS: 'view_users',
    UPLOAD_DOCUMENT: 'upload_document',
    UPDATE_DOCUMENT: 'update_document',
    DELETE_DOCUMENT: 'delete_document',
    VIEW_ALL_DOCUMENTS: 'view_all_documents',
    VIEW_ACTIVE_DOCUMENTS: 'view_active_documents',
    SEARCH_DOCUMENTS: 'search_documents',
    VIEW_DOCUMENT_BY_ID: 'view_document_by_id',
    VIEW_AUDIT_LOGS: 'view_audit_logs'
  },
  
  ROLE_PERMISSIONS: {
    admin: [
      'create_user', 'view_users', 'upload_document', 'update_document',
      'delete_document', 'view_all_documents', 'view_active_documents',
      'search_documents', 'view_document_by_id', 'view_audit_logs'
    ],
    docs_manager: [
      'upload_document', 'update_document', 'delete_document',
      'view_all_documents', 'view_active_documents', 'search_documents',
      'view_document_by_id'
    ],
    staff: [
      'upload_document', 'update_document', 'view_all_documents',
      'view_active_documents', 'search_documents', 'view_document_by_id'
    ],
    user: [
      'view_active_documents', 'search_documents', 'view_document_by_id'
    ]
  },
  
  MAX_LOGIN_ATTEMPTS: 7,
  BLOCK_DURATION: 24 * 60 * 60 * 1000 // 24 hours
};