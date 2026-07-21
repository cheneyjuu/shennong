/**
 * 后端 API 调用封装 —— Taro.request 版本（与 yaochi lib/api.ts 同心智）。
 *
 * - 统一注入 Bearer token；
 * - JWT 到期时自动轮换刷新凭证并重放一次原请求；
 * - 刷新失败或重放仍为 401 才触发登出回调；
 * - 解 Result 信封 {code,msg,data,errorType,needRetry}，code !== 200 抛 ApiError；
 * - 与 yaochi 跨端心智一致，便于团队切换。
 */
import Taro from '@tarojs/taro'
import env from '@/config/env'
import {
  clearSession,
  getRefreshToken,
  getToken,
  isAccessTokenExpiringSoon,
  renewStoredSession,
  type Session,
  type SessionTokenResponse
} from './auth'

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
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

/** 刷新完成后同步全局状态，避免页面继续展示过期会话资料。 */
let onSessionRefreshed: ((session: Session) => void) | null = null
export function setSessionRefreshedHandler(fn: ((session: Session) => void) | null) {
  onSessionRefreshed = fn
}

let refreshInFlight: Promise<string | null> | null = null

interface ApiEnvelope<T> {
  code: number
  msg?: string
  data?: T
  errorType?: string
  needRetry?: boolean
}

/**
 * 使用一次性旋转的刷新凭证续期，并让并发业务请求共享同一任务，避免重复消费刷新凭证。
 */
function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) return null
    try {
      const response = await Taro.request<ApiEnvelope<SessionTokenResponse>>({
        url: `${env.API_BASE_URL}/auth/refresh`,
        method: 'POST',
        data: { refreshToken },
        header: { 'Content-Type': 'application/json' }
      })
      if (response.statusCode !== 200 || response.data.code !== 200 || !response.data.data) {
        return null
      }
      const session = renewStoredSession(response.data.data)
      if (!session) return null
      onSessionRefreshed?.(session)
      return session.token
    } catch {
      return null
    }
  })().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  data?: unknown
  auth?: boolean
  headers?: Record<string, string>
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', data, auth = true, headers = {} } = opts
  const managedSession = auth
  let token = getToken()
  if (managedSession && isAccessTokenExpiringSoon()) {
    token = (await refreshAccessToken()) ?? token
  }

  const send = (currentToken: string | null) => {
    const header: Record<string, string> = { 'Content-Type': 'application/json', ...headers }
    if (auth && currentToken) header.Authorization = `Bearer ${currentToken}`
    return Taro.request({
      url: `${env.API_BASE_URL}${path}`,
      method,
      data,
      header
    })
  }

  let resp
  try {
    resp = await send(token)
  } catch {
    throw new ApiError(-1, '网络异常，请检查后端服务是否启动', 'NETWORK', true)
  }

  // 收到 401 时使用刷新凭证轮换 JWT，并完整重放一次原始请求。
  if (resp.statusCode === 401 && managedSession) {
    const renewedToken = await refreshAccessToken()
    if (renewedToken) {
      try {
        resp = await send(renewedToken)
      } catch {
        throw new ApiError(-1, '网络异常，请检查后端服务是否启动', 'NETWORK', true)
      }
    }
  }

  if (resp.statusCode === 401) {
    if (managedSession) {
      clearSession()
      onUnauthorized?.()
    }
    throw new ApiError(401, '登录已失效，请重新登录', 'AUTH', false)
  }

  const payload = resp.data as ApiEnvelope<T>

  if (payload.code !== 200) {
    throw new ApiError(payload.code, payload.msg ?? '请求失败', payload.errorType, payload.needRetry)
  }
  return payload.data as T
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'GET' })
}
export function apiPost<T>(path: string, data?: unknown, opts?: { auth?: boolean; headers?: Record<string, string> }): Promise<T> {
  return request<T>(path, { method: 'POST', data, auth: opts?.auth, headers: opts?.headers })
}
export function apiPatch<T>(path: string, data?: unknown): Promise<T> {
  return request<T>(path, { method: 'PATCH', data })
}
export function apiDelete<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' })
}

/**
 * 从已备案的后端 API 域名读取受控原始文件。
 *
 * 文件仍经过与普通接口相同的登录续期和权限校验，但不按 Result 信封解析。
 */
export async function apiGetArrayBuffer(path: string): Promise<ArrayBuffer> {
  let token = getToken()
  if (isAccessTokenExpiringSoon()) {
    token = (await refreshAccessToken()) ?? token
  }

  const send = (currentToken: string | null) => {
    const header: Record<string, string> = { Accept: 'application/octet-stream' }
    if (currentToken) header.Authorization = `Bearer ${currentToken}`
    return Taro.request<ArrayBuffer>({
      url: `${env.API_BASE_URL}${path}`,
      method: 'GET',
      header,
      responseType: 'arraybuffer'
    })
  }

  let resp
  try {
    resp = await send(token)
  } catch {
    throw new ApiError(-1, '材料下载失败，请检查网络连接', 'NETWORK', true)
  }

  if (resp.statusCode === 401) {
    const renewedToken = await refreshAccessToken()
    if (renewedToken) {
      try {
        resp = await send(renewedToken)
      } catch {
        throw new ApiError(-1, '材料下载失败，请检查网络连接', 'NETWORK', true)
      }
    }
  }

  if (resp.statusCode === 401) {
    clearSession()
    onUnauthorized?.()
    throw new ApiError(401, '登录已失效，请重新登录', 'AUTH', false)
  }
  if (resp.statusCode === 403) {
    throw new ApiError(403, '当前账号无权查看该材料', 'AUTH', false)
  }
  if (resp.statusCode === 404) {
    throw new ApiError(404, '材料不存在或当前不可查看', 'BUSINESS', false)
  }
  if (resp.statusCode === 503) {
    throw new ApiError(503, '材料存储暂不可用，请稍后重试', 'SYSTEM', true)
  }
  if (resp.statusCode < 200 || resp.statusCode >= 300) {
    throw new ApiError(resp.statusCode, '材料下载失败，请稍后重试', 'NETWORK', true)
  }
  if (!(resp.data instanceof ArrayBuffer) || resp.data.byteLength === 0) {
    throw new ApiError(resp.statusCode, '材料内容为空或格式异常', 'SYSTEM', true)
  }
  return resp.data
}

export async function apiUpload<T>(
  path: string,
  filePath: string,
  name: string,
  formData: Record<string, string>
): Promise<T> {
  let token = getToken()
  if (isAccessTokenExpiringSoon()) {
    token = (await refreshAccessToken()) ?? token
  }

  const send = (currentToken: string | null) => {
    const header: Record<string, string> = {}
    if (currentToken) header.Authorization = `Bearer ${currentToken}`
    return Taro.uploadFile({
      url: `${env.API_BASE_URL}${path}`,
      filePath,
      name,
      formData,
      header
    })
  }

  let resp
  try {
    resp = await send(token)
  } catch {
    throw new ApiError(-1, '附件上传失败，请检查网络连接', 'NETWORK', true)
  }

  if (resp.statusCode === 401) {
    const renewedToken = await refreshAccessToken()
    if (renewedToken) {
      try {
        resp = await send(renewedToken)
      } catch {
        throw new ApiError(-1, '附件上传失败，请检查网络连接', 'NETWORK', true)
      }
    }
  }

  if (resp.statusCode === 401) {
    clearSession()
    onUnauthorized?.()
    throw new ApiError(401, '登录已失效，请重新登录', 'AUTH', false)
  }

  let payload: ApiEnvelope<T>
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
