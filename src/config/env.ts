/**
 * 环境配置入口。Taro 编译时按 process.env.TARO_APP_ENV 选 dev / prod。
 *
 * 优先级：
 *   1. process.env.TARO_APP_ENV === 'prod' → 生产环境
 *   2. process.env.NODE_ENV === 'production' && TARO_APP_ENV !== 'dev' → 生产环境
 *   3. 其他全部走开发环境（安全默认——避免误打 prod 域名）
 *
 * USE_MOCK 控制 lib/* 的通用 mock 数据；单模块可用更细粒度开关覆盖。
 */
import devEnv from './env.dev'
import prodEnv from './env.prod'

export interface EnvConfig {
  API_BASE_URL: string
  USE_MOCK: boolean
  USE_REMINDER_MOCK?: boolean
  FACE_AUTH_PROVIDER: 'mock' | 'wechat' | 'tencent' | 'aliyun'
}

const explicitEnv = process.env.TARO_APP_ENV
const isExplicitProd = explicitEnv === 'prod'
const isExplicitDev = explicitEnv === 'dev'
const isProdByNode = !isExplicitDev && process.env.NODE_ENV === 'production' && isExplicitProd

const env: EnvConfig = isExplicitProd || isProdByNode ? prodEnv : devEnv

// 开发期编译产物里能看到这条 log；正式打 prod 时显式触发
// eslint-disable-next-line no-console
console.log('[env] using', isExplicitProd || isProdByNode ? 'PROD' : 'DEV', 'config:', env.API_BASE_URL)

export default env
