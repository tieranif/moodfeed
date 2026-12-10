export const API_BASE = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:8001`

export function apiUrl(path) {
  return `${API_BASE}${path}`
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {})
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new Error('Could not reach the MoodFeed API. Start the backend on port 8001 and try again.')
  }

  if (response.status === 204) return null
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.detail || `Request failed (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }
  return data
}
