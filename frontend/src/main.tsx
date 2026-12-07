import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { bootstrapSession } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { bindRealtimeToSession } from '@/realtime/realtime'
import { router } from '@/routes/router'
import './index.css'

// Restore the session from the refresh cookie while React renders; guarded routes wait for it.
void bootstrapSession()
// Live updates (chat, notifications) follow the session: connected while signed in.
bindRealtimeToSession()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in index.html')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* "user": follow the OS reduced-motion setting for every Motion animation */}
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={300}>
          <RouterProvider router={router} />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
