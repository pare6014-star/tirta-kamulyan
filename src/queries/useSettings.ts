import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateSettingsData, keys } from '@/queries/keys'
import {
  fetchSettings,
  updateSettings,
  type UpdateSettingsInput,
} from '@/services/settingsService'

export function useSettings() {
  return useQuery({
    queryKey: keys.settings(),
    queryFn: fetchSettings,
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateSettingsInput) => updateSettings(input),
    onSuccess: () => invalidateSettingsData(queryClient),
  })
}
