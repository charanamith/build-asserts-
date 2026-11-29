/**
 * Single shared error type.
 *
 * Both the mock API and the live HTTP client throw this exact class, so
 * `err instanceof ApiError` and `err.status` behave identically regardless
 * of which API mode is active.
 */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP status (0 = network unreachable)
   * @param {string} message human-readable message
   * @param {object} [details] optional field-level validation errors
   */
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}
