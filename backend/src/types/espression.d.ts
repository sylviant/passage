import type { Role } from "../modules/auth/token.js";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role; jti: string; exp: number };
    }
  }
}
export {};