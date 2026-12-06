import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

const styles = {
  error: { icon: AlertCircle, box: 'border-destructive/25 bg-destructive-soft', icon_: 'text-destructive' },
  success: { icon: CheckCircle2, box: 'border-success/25 bg-success-soft', icon_: 'text-success' },
  info: { icon: Info, box: 'border-primary/20 bg-primary-soft', icon_: 'text-primary' },
} as const

interface FormAlertProps {
  variant?: keyof typeof styles
  title?: string
  children: ReactNode
  className?: string
  /** Lets a control reference the message with aria-describedby. */
  id?: string
}

/** A message about the whole form (not one field): a failed sign-in, a sent link, an expired token. */
export function FormAlert({ variant = 'error', title, children, className, id }: FormAlertProps) {
  const { icon: Icon, box, icon_ } = styles[variant]
  return (
    <div
      id={id}
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border px-3.5 py-3 text-sm', box, className)}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', icon_)} strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 space-y-1 text-foreground">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className="text-foreground/85">{children}</div>
      </div>
    </div>
  )
}
