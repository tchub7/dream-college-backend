export const API_MESSAGES = {
  AUTH: {
    LOGIN_SUCCESS: 'Login successful',
    LOGOUT_SUCCESS: 'Logout successful',
    UNAUTHORIZED: 'Authentication required',
    FORBIDDEN: 'You do not have permission to perform this action',
    ACCOUNT_DEACTIVATED: 'Account is deactivated',
  },
  USER: {
    FETCHED: 'Users fetched successfully',
    CREATED: 'User created successfully',
    UPDATED: 'User updated successfully',
    DELETED: 'User deleted successfully',
    NOT_FOUND: 'User not found',
    CREATE_FAILED: 'Failed to create user',
    EMAIL_ALREADY_EXISTS: 'Email already registered',
    MOBILE_ALREADY_EXISTS: 'Mobile already registered',
    DUPLICATE: 'User already exists',
  },
  STUDENT: {
    FETCHED: 'Students fetched successfully',
    CREATED: 'Student created successfully',
    UPDATED: 'Student updated successfully',
    DELETED: 'Student deleted successfully',
    NOT_FOUND: 'Student not found',
    CREATE_FAILED: 'Failed to create student',
  },
  ADDRESS: {
    CREATE_FAILED: 'Failed to create student address',
  },
  COMMON: {
    SUCCESS: 'Operation completed successfully',
    BAD_REQUEST: 'Invalid request',
    INTERNAL_ERROR: 'Internal server error',
  },
} as const;

export const ERROR_CODES = {
  // Auth
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  ACCOUNT_DEACTIVATED: 'ACCOUNT_DEACTIVATED',

  // Common
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
