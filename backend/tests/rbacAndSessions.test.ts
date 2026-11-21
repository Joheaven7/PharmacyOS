import { describe, it, expect } from 'vitest';
import { requireRole, requirePermission } from '../src/middleware/authMiddleware';
import { Request, Response } from 'express';

describe('RBAC & Permission Middleware Unit Tests', () => {
  it('should allow user with required role to pass requireRole', () => {
    let nextCalled = false;
    let nextError: unknown = null;

    const req = {
      context: {
        roles: ['OWNER', 'PHARMACIST'],
        user: { id: 'u-1', roles: ['OWNER', 'PHARMACIST'] },
      },
    } as unknown as Request;

    const middleware = requireRole('OWNER', 'MANAGER');
    middleware(req, {} as Response, (err) => {
      nextCalled = true;
      nextError = err;
    });

    expect(nextCalled).toBe(true);
    expect(nextError).toBeUndefined();
  });

  it('should reject user missing required role in requireRole', () => {
    let nextError: any = null;

    const req = {
      context: {
        roles: ['CASHIER'],
        user: { id: 'u-2', roles: ['CASHIER'] },
      },
    } as unknown as Request;

    const middleware = requireRole('OWNER', 'MANAGER');
    middleware(req, {} as Response, (err) => {
      nextError = err;
    });

    expect(nextError).not.toBeNull();
    expect(nextError?.statusCode).toBe(403);
  });

  it('should allow OWNER wildcard access through requirePermission regardless of specific permission', () => {
    let nextCalled = false;
    let nextError: unknown = null;

    const req = {
      context: {
        roles: ['OWNER'],
        permissions: ['products.view'], // doesn't have settings.manage explicitly
        user: { id: 'u-owner', roles: ['OWNER'], permissions: ['products.view'] },
      },
    } as unknown as Request;

    const middleware = requirePermission('settings.manage');
    middleware(req, {} as Response, (err) => {
      nextCalled = true;
      nextError = err;
    });

    expect(nextCalled).toBe(true);
    expect(nextError).toBeUndefined();
  });

  it('should allow non-owner user with explicit permission through requirePermission', () => {
    let nextCalled = false;
    let nextError: unknown = null;

    const req = {
      context: {
        roles: ['PHARMACIST'],
        permissions: ['inventory.view', 'inventory.adjust'],
        user: { id: 'u-pharm', roles: ['PHARMACIST'], permissions: ['inventory.view', 'inventory.adjust'] },
      },
    } as unknown as Request;

    const middleware = requirePermission('inventory.adjust');
    middleware(req, {} as Response, (err) => {
      nextCalled = true;
      nextError = err;
    });

    expect(nextCalled).toBe(true);
    expect(nextError).toBeUndefined();
  });

  it('should reject non-owner user missing explicit permission in requirePermission with 403', () => {
    let nextError: any = null;

    const req = {
      context: {
        roles: ['CASHIER'],
        permissions: ['sales.create', 'sales.view'],
        user: { id: 'u-cashier', roles: ['CASHIER'], permissions: ['sales.create', 'sales.view'] },
      },
    } as unknown as Request;

    const middleware = requirePermission('settings.manage');
    middleware(req, {} as Response, (err) => {
      nextError = err;
    });

    expect(nextError).not.toBeNull();
    expect(nextError?.statusCode).toBe(403);
  });
});
