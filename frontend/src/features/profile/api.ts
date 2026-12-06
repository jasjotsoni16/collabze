import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { UserAccount } from '@/features/auth/types'
import type { SkillChoice } from '@/features/skills/types'
import type { Profile, ProfileInput } from './types'

export const profileKeys = {
  all: ['profiles'] as const,
  mine: () => [...profileKeys.all, 'me'] as const,
  byUsername: (username: string) => [...profileKeys.all, 'user', username.toLowerCase()] as const,
}

export const profileApi = {
  mine: () => api.get<Profile>('/me/profile').then((response) => response.data),

  byUsername: (username: string) =>
    api.get<Profile>(`/users/${encodeURIComponent(username)}`).then((response) => response.data),

  update: (input: ProfileInput) => api.put<Profile>('/me/profile', input).then((response) => response.data),

  replaceSkills: (skills: SkillChoice[]) =>
    api.put<Profile>('/me/skills', { skills }).then((response) => response.data),

  uploadAvatar: (picture: Blob) => {
    const body = new FormData()
    body.append('file', picture, 'avatar.jpg')
    return api.post<UserAccount>('/me/avatar', body).then((response) => response.data)
  },

  removeAvatar: () => api.delete<UserAccount>('/me/avatar').then((response) => response.data),
}

export function useMyProfile() {
  return useQuery({ queryKey: profileKeys.mine(), queryFn: profileApi.mine })
}

export function useProfile(username: string) {
  return useQuery({ queryKey: profileKeys.byUsername(username), queryFn: () => profileApi.byUsername(username) })
}
