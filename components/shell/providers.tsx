'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { ToastProvider } from '@/components/ui/toast'
import { ApiError } from '@/lib/api/client'

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        // Only a server that does not answer is worth another try. "No access" stays "no access".
        retry: (failures, error) => error instanceof ApiError && error.code === 'service_down' && failures < 3,
        retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15_000),
      },
      // A change is never sent twice by itself, and never kept to be sent later when the phone is online again.
      mutations: { retry: false, networkMode: 'always' },
    },
  })
}

/** Lives in memory only and is made new for each person (see the key in app/(app)/layout.tsx). */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient)
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  )
}
