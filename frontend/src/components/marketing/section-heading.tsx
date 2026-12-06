import { cn } from '@/lib/utils'

interface SectionHeadingProps {
  id?: string
  eyebrow: string
  title: string
  description?: string
  align?: 'left' | 'center'
  className?: string
}

/** Eyebrow in mono (a code-comment label), display-face title, optional lead. */
export function SectionHeading({ id, eyebrow, title, description, align = 'left', className }: SectionHeadingProps) {
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      <p className="font-mono text-xs text-muted-foreground">{`// ${eyebrow}`}</p>
      <h2 id={id} className="mt-3 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground">{description}</p>
      ) : null}
    </div>
  )
}
