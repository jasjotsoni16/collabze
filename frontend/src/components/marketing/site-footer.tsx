import { FolderGit2 } from 'lucide-react'
import { Logo } from '@/components/common/logo'
import { Container } from '@/components/layout/container'

const REPO_URL = 'https://github.com/jasjotsoni16/collabze'
const YEAR = new Date().getFullYear()

const linkClass =
  'rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <Container className="flex flex-col gap-10 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">
            Post project ideas, find the teammates you are missing, build together and ship.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-16 gap-y-3 text-sm">
          <a className={linkClass} href="/#how-it-works">
            How it works
          </a>
          <a className={linkClass} href="/#features">
            Features
          </a>
          <a className={linkClass} href="/#faq">
            FAQ
          </a>
          <a className={`${linkClass} inline-flex items-center gap-1.5`} href={REPO_URL} target="_blank" rel="noreferrer">
            <FolderGit2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            GitHub
          </a>
        </nav>
      </Container>
      <Container className="border-t border-border py-6">
        <p className="font-mono text-xs text-muted-foreground">© {YEAR} Collabze</p>
      </Container>
    </footer>
  )
}
