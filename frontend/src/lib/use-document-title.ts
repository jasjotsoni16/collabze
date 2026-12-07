import { useEffect } from 'react'

/** Sets the tab title to "<title> · Collabze" while the page is shown; nothing while `title` is undefined. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Collabze`
  }, [title])
}
