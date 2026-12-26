'use client'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { api } from './client'
import { useRead } from './hooks'
import type { AuditFilter, AuditLog } from './types'

const PAGE = 50

export const useAuditLog = (filter: AuditFilter) => useRead<AuditLog>('audit', '/audit-log', filter)

/** Loads 50 more each time. New entries push old ones down, so the same one can come twice and is shown once. */
export const useAuditPages = (filter: Omit<AuditFilter, 'limit' | 'offset'>) =>
  useInfiniteQuery({
    queryKey: ['audit', '/audit-log', 'pages', filter],
    queryFn: ({ pageParam, signal }) => api.get<AuditLog>('/audit-log', { ...filter, limit: PAGE, offset: pageParam }, signal),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.entries.length < PAGE ? undefined : pages.length * PAGE),
    placeholderData: keepPreviousData,
    select: ({ pages }) => ({
      total: pages.at(-1)?.total ?? 0,
      entries: [...new Map(pages.flatMap((page) => page.entries).map((entry) => [entry.id, entry])).values()],
    }),
  })
