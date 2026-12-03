import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateSettingsData, keys } from '@/queries/keys'
import {
  archiveCategory,
  createCategory,
  fetchCategories,
  restoreCategory,
  updateCategory,
  type CreateCategoryInput,
} from '@/services/settingsService'

export interface CategoryRef {
  categoryId?: string
  id?: string
}

export interface UpdateCategoryInput extends CategoryRef {
  name: string
}

type CategoryInput = string | CategoryRef

function categoryIdOf(input: CategoryInput): string {
  if (typeof input === 'string') return input
  const id = input.categoryId ?? input.id
  if (!id) throw new Error('Kategori tidak ditemukan.')
  return id
}

/**
 * Mengembalikan semua kategori (termasuk yang diarsipkan) supaya pengelola
 * kategori bisa menampilkan dan memulihkan arsip. Form transaksi wajib
 * menyaring `!is_system && !archived_at`.
 */
export function useCategories() {
  return useQuery({
    queryKey: keys.categories(),
    queryFn: fetchCategories,
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSuccess: () => invalidateSettingsData(queryClient),
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateCategoryInput) =>
      updateCategory(categoryIdOf(input), { name: input.name }),
    onSuccess: () => invalidateSettingsData(queryClient),
  })
}

export function useArchiveCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CategoryInput) => archiveCategory(categoryIdOf(input)),
    onSuccess: () => invalidateSettingsData(queryClient),
  })
}

export function useRestoreCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CategoryInput) => restoreCategory(categoryIdOf(input)),
    onSuccess: () => invalidateSettingsData(queryClient),
  })
}
