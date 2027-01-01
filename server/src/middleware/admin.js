import { isAdminRequest } from "../adminSession.js";
import { httpError } from "../errors.js";

export function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    throw httpError(401, "Log in as admin first.");
  }
  next();
}
