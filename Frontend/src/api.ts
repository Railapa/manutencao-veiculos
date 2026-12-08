import axios from "axios"

export const API = "http://localhost:3000"

export function readApiError(err: unknown, fallback: string) {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: unknown } | undefined
    if (typeof data?.error === "string" && data.error) return data.error
  }
  return fallback
}
