/**
 * 关联业务：微信认证完成前的体验版，通过手工手机号模拟微信取号，连接远程测试服务。
 *
 * 该环境不用于正式发布；正式包始终使用 env.prod.ts 的微信原生手机号授权。
 */
import type { EnvConfig } from './env'

const preview: EnvConfig = {
  API_BASE_URL: 'https://pangu.iamedu.cn/pangu/api/v1',
  USE_MOCK: false,
  USE_REMINDER_MOCK: false,
  FACE_AUTH_PROVIDER: 'wechat',
  PHONE_AUTH_MODE: 'manual-dev',
  MANUAL_PHONE_LOGIN_CODE: '123456'
}

export default preview
