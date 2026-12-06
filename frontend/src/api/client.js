import axios from 'axios'
import { loadSession } from './session.js'

export const API_URL = import.meta.env.VITE_API_URL

const client = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = loadSession()?.token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function sentence(text) {
  const trimmed = String(text).trim()
  if (!trimmed) return ''
  const capped = trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
  return /[.!?]$/.test(capped) ? capped : `${capped}.`
}

export function toApiError(error) {
  if (error.response) {
    const data = error.response.data ?? {}
    const text = data.message || data.error
    return {
      status: error.response.status,
      message: text ? sentence(text) : 'Something went wrong on the server. Please try again.',
      field: data.field,
    }
  }
  if (error.request) {
    return { status: 0, message: "Couldn't reach the server. Check your connection and try again." }
  }
  return { status: -1, message: error.message || 'Unexpected error.' }
}

export default client
