/**
 * Shared types between frontend and backend
 * This ensures type safety across the full stack
 */

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

export interface HealthCheck {
  status: 'healthy' | 'degraded' | 'down'
  timestamp: string
  version: string
}

