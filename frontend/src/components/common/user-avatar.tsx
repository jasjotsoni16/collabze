import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

type Size = 'sm' | 'md' | 'lg' | 'xl'

interface UserAvatarProps {
  name: string
  src?: string | null
  size?: Size
  className?: string
}

const radixSize = { sm: 'sm', md: 'default', lg: 'lg', xl: 'lg' } as const
const boxSize: Record<Size, string> = { sm: '', md: '', lg: '', xl: 'size-20' }
const textSize: Record<Size, string> = {
  sm: 'text-[0.5625rem]',
  md: 'text-[0.6875rem]',
  lg: 'text-[0.8125rem]',
  xl: 'text-xl',
}

/** Profile picture with an initials fallback. Neutral colours: avatars are identity, not status. */
export function UserAvatar({ name, src, size = 'md', className }: UserAvatarProps) {
  return (
    <Avatar size={radixSize[size]} className={cn('overflow-hidden', boxSize[size], className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className={cn('bg-secondary font-medium tracking-tight text-foreground/75', textSize[size])}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
