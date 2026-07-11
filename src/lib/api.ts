/**
 * 后端 API 调用封装 —— Taro.request 版本（与 yaochi lib/api.ts 同心智）。
 *
 * - 统一注入 Bearer token；
 * - 401 触发登出回调（清 session + 跳登录页）；
 * - 解 Result 信封 {code,msg,data,errorType,needRetry}，code !== 200 抛 ApiError；
 * - 与 yaochi 跨端心智一致，便于团队切换。
 */
import Taro from '@tarojs/taro'
import env from '@/config/env'
import { getToken, clearSession } from './auth'

/** 后端业务错误（code !== 200）。 */
export class ApiError extends Error {
  code: number
  errorType?: string
  needRetry?: boolean
  constructor(code: number, msg: string, errorType?: string, needRetry?: boolean) {
    super(msg)
    this.name = 'ApiError'
    this.code = code
    this.errorType = errorType
    this.needRetry = needRetry
  }
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  data?: unknown
  auth?: boolean
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', data, auth = true } = opts
  const header: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) {
    const token = getToken()
    if (token) header['Authorization'] = `Bearer ${token}`
  }

  let resp
  try {
    resp = await Taro.request({
      url: `${env.API_BASE_URL}${path}`,
      method,
      data,
      header
    })
  } catch (e) {
    throw new ApiError(-1, '网络异常，请检查后端服务是否启动', 'NETWORK', true)
  }

  if (resp.statusCode === 401) {
    clearSession()
    onUnauthorized?.()
    throw new ApiError(401, '登录已失效，请重新登录', 'AUTH', false)
  }

  const payload = resp.data as {
    code: number
    msg?: string
    data?: T
    errorType?: string
    needRetry?: boolean
  }

  if (payload.code !== 200) {
    throw new ApiError(payload.code, payload.msg ?? '请求失败', payload.errorType, payload.needRetry)
  }
  return payload.data as T
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'GET' })
}
export function apiPost<T>(path: string, data?: unknown, opts?: { auth?: boolean }): Promise<T> {
  return request<T>(path, { method: 'POST', data, auth: opts?.auth })
}
export function apiPatch<T>(path: string, data?: unknown): Promise<T> {
  return request<T>(path, { method: 'PATCH', data })
}
export function apiDelete<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' })
}

export async function apiUpload<T>(
  path: string,
  filePath: string,
  name: string,
  formData: Record<string, string>
): Promise<T> {
  const header: Record<string, string> = {}
  const token = getToken()
  if (token) header.Authorization = `Bearer ${token}`

  let resp
  try {
    resp = await Taro.uploadFile({
      url: `${env.API_BASE_URL}${path}`,
      filePath,
      name,
      formData,
      header
    })
  } catch {
    throw new ApiError(-1, '附件上传失败，请检查网络连接', 'NETWORK', true)
  }

  if (resp.statusCode === 401) {
    clearSession()
    onUnauthorized?.()
    throw new ApiError(401, '登录已失效，请重新登录', 'AUTH', false)
  }

  let payload: {
    code: number
    msg?: string
    data?: T
    errorType?: string
    needRetry?: boolean
  }
  try {
    payload = JSON.parse(resp.data)
  } catch {
    throw new ApiError(resp.statusCode, '附件上传响应格式错误', 'NETWORK', true)
  }
  if (payload.code !== 200) {
    throw new ApiError(payload.code, payload.msg ?? '附件上传失败', payload.errorType, payload.needRetry)
  }
  return payload.data as T
}
