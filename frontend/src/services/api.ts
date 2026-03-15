import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export type Source = 'outlook' | 'gemini' | 'carry' | 'manual' | 'ai'

export interface Todo {
  id: number
  date: string
  text: string
  source: Source
  meta: string
  priority: 1 | 2 | 3
  done: boolean
  created_at: string
  updated_at: string
}

export interface AppSettings {
  azure_client_id?: string
  azure_tenant_id?: string
  gemini_url?: string
  gemini_user?: string
  gemini_pass?: string
  gemini_api_token?: string
  max_emails?: string
  max_gemini?: string
  anthropic_api_key?: string
}

export interface GenerateResult {
  date: string
  generated: number
  sources: { outlook: string; gemini: string; carried: number }
  todos: Todo[]
}

// Todos
export const getTodos = (date: string) =>
  api.get<Todo[]>(`/todos/?date=${date}`).then(r => r.data)

export const createTodo = (data: { text: string; source?: Source; meta?: string; priority?: number; date?: string }) =>
  api.post<Todo>('/todos/', data).then(r => r.data)

export const updateTodo = (id: number, data: { text?: string; done?: boolean; priority?: number }) =>
  api.patch<Todo>(`/todos/${id}`, data).then(r => r.data)

export const deleteTodo = (id: number) =>
  api.delete(`/todos/${id}`)

export const carryOver = () =>
  api.post<{ carried: number; todos: Todo[] }>('/todos/carry').then(r => r.data)

// Generate
export const generateTodos = (date: string, max_emails = 10, max_gemini = 15) =>
  api.post<GenerateResult>('/generate/', { date, max_emails, max_gemini }).then(r => r.data)

// Settings
export const getSettings = () =>
  api.get<AppSettings>('/settings/').then(r => r.data)

export const saveSetting = (key: string, value: string) =>
  api.put(`/settings/${key}`, { value }).then(r => r.data)

// Outlook OAuth
export const getOutlookStatus = () =>
  api.get<{ connected: boolean; expires_at?: number }>('/outlook/status').then(r => r.data)

export const connectOutlook = (code: string, code_verifier: string) =>
  api.post('/outlook/callback', { code, code_verifier }).then(r => r.data)

export const disconnectOutlook = () =>
  api.delete('/outlook/disconnect').then(r => r.data)

// Gemini
export const getGeminiStatus = () =>
  api.get<{ configured: boolean; url: string }>('/gemini/status').then(r => r.data)
