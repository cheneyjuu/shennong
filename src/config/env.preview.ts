/**
 * 关联业务：微信认证完成前的体验版，通过手工手机号模拟微信取号，连接远程测试服务。
 *
 * 该环境不用于正式发布；正式包始终使用 env.prod.ts 的微信原生手机号授权。
 */
import type { EnvConfig } from './env'

const preview: EnvConfig = {
  BUILD_TARGET: 'preview',
  BUILD_SENTINEL: '__PANGU_BUILD_PREVIEW__',
  API_BASE_URL: 'https://pangu.iamedu.cn/pangu/api/v1',
  USE_MOCK: false,
  USE_REMINDER_MOCK: false,
  // 体验版先验证真机摄像头采集链路；后端只记录测试回执，不提升 L3。
  FACE_AUTH_PROVIDER: 'camera-mock',
  PHONE_AUTH_MODE: 'manual-dev',
  MANUAL_PHONE_LOGIN_CODE: '123456'
}

export default preview
