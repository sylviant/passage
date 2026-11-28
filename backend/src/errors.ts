export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export class AuthError extends AppError {
  constructor(message = "Authentification requise") {
    super(401, "NON_AUTHENTIFIE", message);
  }
}
export class ForbiddenError extends AppError {
  constructor(message = "Accès interdit") {
    super(403, "INTERDIT", message);
  }
}
export class NotFoundError extends AppError {
  constructor(message = "Ressource introuvable") {
    super(404, "INTROUVABLE", message);
  }
}