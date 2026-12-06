import axios from 'axios'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api'

const TOKEN_KEY = 'kanban-access-token'
const SESSION_TOKEN_KEY = 'kanban-session-token'

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(SESSION_TOKEN_KEY)
}

export function storeAccessToken(token, rememberMe = false) {
  clearAccessToken()
  const storage = rememberMe ? localStorage : sessionStorage
  storage.setItem(rememberMe ? TOKEN_KEY : SESSION_TOKEN_KEY, token)
}

export function clearAccessToken() {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(SESSION_TOKEN_KEY)
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !/\/auth\/(login|register)$/.test(error.config?.url ?? '')
    ) {
      clearAccessToken()
      window.dispatchEvent(new Event('kanban:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error, fallback = 'The request could not be completed.') {
  return error.response?.data?.error?.message || error.message || fallback
}

export function apiData(promise) {
  return promise.then((response) => response.data.data)
}
