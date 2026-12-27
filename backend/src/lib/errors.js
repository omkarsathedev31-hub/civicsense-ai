export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (m, d) => new ApiError(400, m, d);
export const unauthorised = (m = 'Please log in') => new ApiError(401, m);
export const forbidden = (m = 'You do not have permission to do this') => new ApiError(403, m);
export const notFound = (what = 'Item') => new ApiError(404, `${what} not found`);
export const conflict = (m) => new ApiError(409, m);
