export const API_MESSAGES = {
  STUDENT: {
    FETCHED: 'Students fetched successfully',
    CREATED: 'Student created successfully',
    UPDATED: 'Student updated successfully',
    DELETED: 'Student deleted successfully',
    NOT_FOUND: 'Student not found',
    CREATE_FAILED: 'Failed to create student',
  },

  AUTH: {
    LOGIN_SUCCESS: 'Login successful',
    LOGOUT_SUCCESS: 'Logout successful',
    UNAUTHORIZED: 'Authentication required',
    FORBIDDEN: 'You do not have permission to perform this action',
  },
  USERS: {
    USER_CREATE_FAILED: 'No row returned from insert',
    USER_FETCHED: 'Users fetched successfully',
    USER_CREATED: 'User created successfully',
    USER_UPDATED: 'User updated successfully',
    USER_DELETED: 'User deleted successfully',
    USER_NOT_FOUND: 'User not found',
    EMAIL_ALREADY_EXISTS: 'Email already registered',
    MOBILE_ALREADY_EXISTS: 'Mobile already registered',
    DUPLICATE_USER: 'User already exists',
  },
  COMMON: {
    SUCCESS: 'Operation completed successfully',
    BAD_REQUEST: 'Invalid request',
    INTERNAL_ERROR: 'Internal server error',
  },

  ADDRESS: {
    CREATE_FAILED: 'Failed to create student address',
  },
} as const;
