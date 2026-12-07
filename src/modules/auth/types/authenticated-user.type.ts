import { UserRole } from '../../../generated/prisma/enums.js';

export interface AuthenticatedUser {
  id: string;
  gamerTag: string;
  email: string;
  role: UserRole;
  publisherId: string | null;
}
