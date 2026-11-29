import { ApiError } from "../services/api";

export function isInvalidSessionError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 401 ||
      (error.status === 404 && error.message === "User not found"))
  );
}
