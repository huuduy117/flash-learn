/**
 * Utility for handling API errors with user-friendly messages
 */

export interface ApiErrorResponse {
  message: string;
  code?: string;
  details?: string;
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Extract user-friendly error message from various error formats
 */
export const getErrorMessage = (error: any): string => {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.message) {
    return error.message;
  }

  return "An unexpected error occurred";
};

/**
 * Extract error code for analytics or debugging
 */
export const getErrorCode = (error: any): string => {
  if (error instanceof ApiError) {
    return error.code || "UNKNOWN";
  }

  return error?.response?.data?.code || "NETWORK_ERROR";
};

/**
 * Check if error is due to authentication/authorization
 */
export const isAuthError = (error: any): boolean => {
  const statusCode = error?.response?.status;
  return statusCode === 401 || statusCode === 403;
};

/**
 * Check if error is a validation error
 */
export const isValidationError = (error: any): boolean => {
  const statusCode = error?.response?.status;
  return statusCode === 400;
};

/**
 * Check if error is a not found error
 */
export const isNotFoundError = (error: any): boolean => {
  const statusCode = error?.response?.status;
  return statusCode === 404;
};
