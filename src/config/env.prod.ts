import type { EnvConfig } from './env'

/**
 * 小程序发布环境配置。
 *
 * 请求域名必须与微信公众平台中配置的 request 合法域名一致，
 * 并通过 HTTPS 访问 Pangu 的统一 API 前缀。
 */
const prod: EnvConfig = {
  BUILD_TARGET: 'prod',
  BUILD_SENTINEL: '__PANGU_BUILD_PROD__',
  API_BASE_URL: 'https://pangu.iamedu.cn/pangu/api/v1',
  USE_MOCK: false,
  FACE_AUTH_PROVIDER: 'wechat',
  PHONE_AUTH_MODE: 'wechat'
}

export default prod
