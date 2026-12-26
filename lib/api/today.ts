'use client'
import { useRead } from './hooks'
import type { Me, Today } from './types'

export const useToday = () => useRead<Today>('today', '/today')
export const useMe = () => useRead<Me>('me', '/me')
