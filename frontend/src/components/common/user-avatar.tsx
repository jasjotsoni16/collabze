import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

interface UserAvatarProps {
  name: string
  src?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const radixSize = { sm: 'sm', md: 'default', lg: 'lg' } as const
const textSize = { sm: 'text-[0.5625rem]', md: 'text-[0.6875rem]', lg: 'text-[0.8125rem]' } as const

/** Profile picture with an initials fallback. Neutral colours: avatars are identity, not status. */
export function UserAvatar({ name, src, size = 'md', className }: UserAvatarProps) {
  return (
    <Avatar size={radixSize[size]} className={cn('overflow-hidden', className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className={cn('bg-secondary font-medium tracking-tight text-foreground/75', textSize[size])}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
