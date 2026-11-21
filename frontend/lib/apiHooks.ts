'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

// --- Types ---
export interface Category {
  id: string;
  name: string;
  description?: string;
  _count?: { medicines: number };
}

export interface Medicine {
  id: string;
  name: string;
  genericName?: string;
  brandName?: string;
  strength?: string;
  dosageForm?: string;
  manufacturer?: string;
  barcode?: string;
  sku?: string;
  unit: string;
  active: boolean;
  categoryId?: string;
  category?: Category;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  active: boolean;
}

export interface Permission {
  id: string;
  code: string;
  module: string;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  code: string;
  description?: string;
  isSystem: boolean;
  rolePermissions?: { permission: Permission }[];
}

// --- Query Keys ---
export const queryKeys = {
  categories: ['categories'] as const,
  medicines: (params?: Record<string, string>) => ['medicines', params] as const,
  suppliers: (search?: string) => ['suppliers', search] as const,
  roles: ['roles'] as const,
  permissions: ['permissions'] as const,
  inventorySummary: (search?: string) => ['inventory', 'summary', search] as const,
  purchases: (status?: string) => ['purchases', status] as const,
};

// --- Custom Hooks ---

export function useCategoriesQuery() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: async (): Promise<Category[]> => {
      const res = await fetch('/api/medicines/categories');
      if (!res.ok) throw new Error('Failed to fetch categories');
      const json = await res.json();
      return json.data.categories;
    },
  });
}

export function useMedicinesQuery(params?: { search?: string; categoryId?: string; page?: number; limit?: number }) {
  const queryParams = new URLSearchParams();
  if (params?.search) queryParams.set('search', params.search);
  if (params?.categoryId) queryParams.set('categoryId', params.categoryId);
  if (params?.page) queryParams.set('page', String(params.page));
  if (params?.limit) queryParams.set('limit', String(params.limit));

  const paramRecord: Record<string, string> = {};
  queryParams.forEach((val, key) => { paramRecord[key] = val; });

  return useQuery({
    queryKey: queryKeys.medicines(paramRecord),
    queryFn: async (): Promise<{ medicines: Medicine[]; pagination?: any }> => {
      const res = await fetch(`/api/medicines?${queryParams.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch medicines');
      const json = await res.json();
      return json.data;
    },
  });
}

export function useSuppliersQuery(search?: string) {
  return useQuery({
    queryKey: queryKeys.suppliers(search),
    queryFn: async (): Promise<Supplier[]> => {
      const url = search && search.trim().length > 0
        ? `/api/suppliers?search=${encodeURIComponent(search.trim())}`
        : '/api/suppliers';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch suppliers');
      const json = await res.json();
      return json.data.suppliers;
    },
  });
}

export function useRolesQuery() {
  return useQuery({
    queryKey: queryKeys.roles,
    queryFn: async (): Promise<Role[]> => {
      const res = await fetch('/api/users/roles');
      if (!res.ok) throw new Error('Failed to fetch roles');
      const json = await res.json();
      return json.data.roles;
    },
  });
}

export function usePermissionsQuery() {
  return useQuery({
    queryKey: queryKeys.permissions,
    queryFn: async (): Promise<Permission[]> => {
      const res = await fetch('/api/users/permissions');
      if (!res.ok) throw new Error('Failed to fetch permissions');
      const json = await res.json();
      return json.data.permissions;
    },
  });
}

export function useInventorySummaryQuery(search?: string) {
  return useQuery({
    queryKey: queryKeys.inventorySummary(search),
    queryFn: async () => {
      const url = search ? `/api/inventory/summary?search=${encodeURIComponent(search)}` : '/api/inventory/summary';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch inventory summary');
      const json = await res.json();
      return json.data;
    },
  });
}

export function usePurchasesQuery(status?: string) {
  return useQuery({
    queryKey: queryKeys.purchases(status),
    queryFn: async () => {
      const url = status ? `/api/purchases?status=${status}` : '/api/purchases';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch purchases');
      const json = await res.json();
      return json.data.purchases;
    },
  });
}
