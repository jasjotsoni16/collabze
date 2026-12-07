import { useRef, useState, type KeyboardEvent } from 'react'
import { SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MESSAGE_MAX } from '../types'

interface ChatComposerProps {
  placeholder: string
  /** Resolves when sent; the text is kept if it rejects. */
  onSend: (body: string) => Promise<unknown>
}

/** Enter sends, Shift+Enter adds a line. Grows with the text up to about six lines. */
export function ChatComposer({ placeholder, onSend }: ChatComposerProps) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const empty = text.trim().length === 0
  const tooLong = text.length > MESSAGE_MAX

  const send = async () => {
    if (empty || tooLong || sending) return
    setSending(true)
    try {
      await onSend(text.trim())
      setText('')
    } catch {
      // The caller reports the error; keep the text so nothing is lost.
    } finally {
      setSending(false)
      field.current?.focus()
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send()
    }
  }

  return (
    <form
      className="flex items-end gap-2 border-t border-border bg-card p-3"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor="chat-message" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-message"
          ref={field}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-invalid={tooLong}
          aria-describedby={text.length > MESSAGE_MAX - 500 ? 'chat-message-count' : undefined}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className={cn(
            'field-sizing-content max-h-40 min-h-10 w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive',
          )}
        />
        {text.length > MESSAGE_MAX - 500 ? (
          <p
            id="chat-message-count"
            className={cn('mt-1 font-mono text-xs', tooLong ? 'text-destructive' : 'text-muted-foreground')}
          >
            {text.length}/{MESSAGE_MAX}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="icon" aria-label="Send message" disabled={empty || tooLong || sending}>
        <SendHorizontal strokeWidth={1.75} />
      </Button>
    </form>
  )
}
