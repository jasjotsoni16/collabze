import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { api } from '@/api/client'

type Reply = { status: number; data?: unknown }
type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>

/**
 * Replaces the HTTP layer of the shared axios instance with in-memory handlers keyed by "METHOD /path".
 * Interceptors still run, so auth headers and the 401 refresh logic are exercised for real.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: InternalAxiosRequestConfig[] = []
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config)
    const key = `${(config.method ?? 'get').toUpperCase()} ${config.url}`
    const handler = routes[key]
    const reply = handler ? await handler(config) : { status: 404, data: { title: 'Not found', status: 404 } }
    const response: AxiosResponse = {
      status: reply.status,
      statusText: String(reply.status),
      data: reply.data,
      headers: new AxiosHeaders(),
      config,
    }
    if (reply.status >= 400) {
      throw new AxiosError(`Request failed with ${reply.status}`, 'ERR_BAD_REQUEST', config, null, response)
    }
    return response
  }
  const previous = api.defaults.adapter
  api.defaults.adapter = adapter
  return {
    calls,
    restore: () => {
      api.defaults.adapter = previous
    },
  }
}
