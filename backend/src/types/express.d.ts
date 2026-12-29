export type PlatformRoleType = 'NONE' | 'PLATFORM_SUPER_ADMIN' | 'PLATFORM_SUPPORT';

export interface RequestUser {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  platformRole?: PlatformRoleType;
}

export interface RequestContext {
  userId?: string;
  organizationId?: string;
  roles: string[];
  permissions: string[];
  platformRole?: PlatformRoleType;
  user?: RequestUser;
  requestId: string;
}

declare global {
  namespace Express {
    interface Request {
      context: RequestContext;
    }
  }
}
