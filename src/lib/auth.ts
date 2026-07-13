/**
 * 会话管理：登录 / token 存取 / Taro.Storage 持久化 / 默认首页路由。
 *
 * 双角色识别：登录后按 user_info 决定首页——
 *   - C_USER → owner/home
 *   - SYS_USER + 移动工作角色 → worker/workbench
 *   - SYS_USER + 管理类角色 → owner/home（只读模式）
 *   - 其他 → 拒绝
 */
import Taro from '@tarojs/taro'
import { apiPost } from './api'

const SESSION_KEY = 'pangu.shennong.session'

export interface UserInfo {
  account_id: number
  identity_type: 'SYS_USER' | 'C_USER'
  active_identity_id: number
  tenant_id: number | null
  dept_type: number | null
  auth_level: number
  role_key: string | null
  permissions: string[]
  /** 当前账户已实名时返回姓名；未实名时为空，不能由产权名册反向补全。 */
  display_name?: string | null
  /** 当前账户本人手机号，仅用于本人侧展示与核验。 */
  phone?: string | null
  /** 当前 token 对应的小区名称，由后端租户上下文返回。 */
  tenant_name?: string | null
  /** 当前小区的物业管理模式，仅用于按后端事实展示。 */
  property_mode?: string | null
  /** 用户单独授权的微信昵称，仅用于 C 端个人资料展示。 */
  wechat_nickname?: string | null
  /** 用户单独授权的微信头像地址，仅用于 C 端个人资料展示。 */
  wechat_avatar_url?: string | null
}

export interface Session {
  token: string
  expiresIn: number
  user: UserInfo
}

// ---- 移动工作端角色白名单：现场催票、责任田巡查、维修工单现场处理。 ----
const WORKER_ROLE_KEYS = new Set([
  'GRID_MEMBER',
  'GRID_OPERATOR',
  'VOLUNTEER',
  'OWNER_REPRESENTATIVE',
  'PROPERTY_MANAGER',
  'PROPERTY_STAFF'
])

// 管理类（在小程序里走业主端只读模式 + 可切身份） ----
const ADMIN_ROLE_KEYS = new Set([
  'COMMITTEE_DIRECTOR',
  'COMMITTEE_MEMBER',
  'COMMITTEE_SECRETARY',
  'PARTY_SECRETARY'
])

// 拒绝登录小程序的角色（请走 PC 管理台） ----
const REJECTED_ROLE_KEYS = new Set([
  'GOV_SUPER_ADMIN',
  'COMMUNITY_ADMIN',
  'SERVICE_PROVIDER_MANAGER',
  'SERVICE_PROVIDER_STAFF'
])

export function getToken(): string | null {
  return loadSession()?.token ?? null
}

export function loadSession(): Session | null {
  try {
    const raw = Taro.getStorageSync(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session) {
  Taro.setStorageSync(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  Taro.removeStorageSync(SESSION_KEY)
}

interface LoginResponse {
  access_token: string
  expires_in: number
  user_info: UserInfo
}

interface SwitchTenantResponse {
  new_access_token: string
  expires_in?: number
  active_tenant_id: number
  active_opid_list: number[]
  user_info?: UserInfo
}

export interface TenantSwitchResult {
  session: Session
  activeTenantId: number
  activeOpids: number[]
}

/**
 * 手机号 + 短信码登录（兜底路径）。
 * `clientPortal=AUTO` 让后端按手机号自动判定身份（依赖后端 PR-A）。
 */
export async function loginByPhone(phone: string, smsCode: string): Promise<Session> {
  const data = await apiPost<LoginResponse>(
    '/auth/login',
    { username: phone, smsCode, loginType: 1, clientPortal: 'AUTO' },
    { auth: false }
  )
  const session: Session = {
    token: data.access_token,
    expiresIn: data.expires_in,
    user: data.user_info
  }
  saveSession(session)
  return session
}

/**
 * 微信小程序原生手机号授权。
 * 小程序只传递一次性授权码，AppSecret、session_key 与原始 openid 均不进入客户端。
 */
export async function loginByWechatPhone(loginCode: string, phoneCode: string): Promise<Session> {
  const data = await apiPost<LoginResponse>(
    '/auth/wechat-phone-login',
    { loginCode, phoneCode },
    { auth: false }
  )
  const session: Session = {
    token: data.access_token,
    expiresIn: data.expires_in,
    user: data.user_info
  }
  saveSession(session)
  return session
}

/**
 * 保存用户再次明确确认的微信昵称和头像。
 * 展示资料不是实名、产权或投票资格依据。
 */
export async function updateWechatProfile(nickname: string | null, avatarUrl: string | null): Promise<Session> {
  const current = loadSession()
  if (!current) {
    throw new Error('当前登录状态已失效，请重新授权')
  }
  const data = await apiPost<{ user_info: UserInfo }>('/auth/wechat-profile', { nickname, avatarUrl })
  const session: Session = { ...current, user: data.user_info }
  saveSession(session)
  return session
}

/**
 * 业主跨小区切换租户上下文。
 * 房产归属、目标 tenant 与可用 opid 均以后端校验结果为准，客户端不自行改写权限事实。
 */
export async function switchOwnerTenant(targetTenantId: number): Promise<TenantSwitchResult> {
  const current = loadSession()
  if (!current) {
    throw new Error('当前登录状态已失效，请重新登录')
  }

  const data = await apiPost<SwitchTenantResponse>('/auth/switch-tenant', { targetTenantId })
  const session: Session = {
    token: data.new_access_token,
    expiresIn: data.expires_in ?? current.expiresIn,
    user: data.user_info ?? {
      ...current.user,
      tenant_id: data.active_tenant_id,
      tenant_name: null,
      property_mode: null
    }
  }
  saveSession(session)

  return {
    session,
    activeTenantId: data.active_tenant_id,
    activeOpids: data.active_opid_list
  }
}

export async function verifyRealName(realName: string, idCardNumber: string): Promise<UserInfo> {
  const data = await apiPost<{ user_info: UserInfo }>('/me/auth/l2', { realName, idCardNumber })
  const session = loadSession()
  if (session) {
    saveSession({ ...session, user: data.user_info })
  }
  return data.user_info
}

export interface IdCardOcrResult {
  recognized: boolean
  provider: string
  realName: string | null
  idCardNumber: string | null
  maskedIdCardNumber: string | null
  reason: string | null
}

/** 调用后端身份证 OCR；不在客户端预填虚构姓名或身份证号。 */
export function recognizeIdCard(imageBase64: string): Promise<IdCardOcrResult> {
  return apiPost<IdCardOcrResult>('/me/auth/l2/ocr', {
    imageBase64,
    cardSide: 'FRONT'
  })
}

/**
 * 登录后跳转的默认首页——按 user_info 决定走业主端还是工作端。
 *
 * @returns 目标页路径（绝对路径，带 /）。null 表示拒绝登录。
 */
export function resolveDefaultPage(user: UserInfo): string | null {
  if (user.identity_type === 'C_USER') {
    return '/pages/owner/home/index'
  }
  if (user.identity_type === 'SYS_USER' && user.role_key) {
    if (WORKER_ROLE_KEYS.has(user.role_key)) {
      return '/pages/worker/workbench/index'
    }
    if (ADMIN_ROLE_KEYS.has(user.role_key)) {
      // 管理类角色在小程序里走业主端只读模式
      return '/pages/owner/home/index'
    }
    if (REJECTED_ROLE_KEYS.has(user.role_key)) {
      return null
    }
  }
  return null
}

export { WORKER_ROLE_KEYS, ADMIN_ROLE_KEYS, REJECTED_ROLE_KEYS }
