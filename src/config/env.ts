/**
 * 环境配置入口。Taro 编译时按 process.env.TARO_APP_ENV 选 dev / preview / prod。
 *
 * 优先级：
 *   1. process.env.TARO_APP_ENV === 'preview' → 体验版环境
 *   2. process.env.TARO_APP_ENV === 'prod' → 生产环境
 *   3. 其他全部走开发环境（安全默认——避免误打 prod 域名）
 *
 * USE_MOCK 控制 lib/* 的通用 mock 数据；单模块可用更细粒度开关覆盖。
 */
import devEnv from './env.dev'
import previewEnv from './env.preview'
import prodEnv from './env.prod'

export interface EnvConfig {
  API_BASE_URL: string
  USE_MOCK: boolean
  USE_REMINDER_MOCK?: boolean
  /** camera-mock 仅验证开发期摄像头采集与测试回执，绝不授予 L3。 */
  FACE_AUTH_PROVIDER: 'camera-mock' | 'wechat' | 'tencent' | 'aliyun'
  /** 手机号登录通道：未认证体验版只允许显式使用开发期手工模拟。 */
  PHONE_AUTH_MODE: 'wechat' | 'manual-dev'
  /** 仅 manual-dev 使用，由后端开发环境 MockSmsVerificationStrategy 校验。 */
  MANUAL_PHONE_LOGIN_CODE?: string
}

const explicitEnv = process.env.TARO_APP_ENV
const isExplicitPreview = explicitEnv === 'preview'
const isExplicitProd = explicitEnv === 'prod'
const env: EnvConfig = isExplicitPreview ? previewEnv : isExplicitProd ? prodEnv : devEnv

// 编译产物保留环境标识，便于真机确认体验版没有误连局域网地址。
// eslint-disable-next-line no-console
console.log('[env] using', isExplicitPreview ? 'PREVIEW' : isExplicitProd ? 'PROD' : 'DEV', 'config:', env.API_BASE_URL)

export default env
