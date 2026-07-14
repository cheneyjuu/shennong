import type { EnvConfig } from './env'

/**
 * 开发环境配置。
 *
 * - API_BASE_URL：真机调试不能使用 127.0.0.1；这里使用当前 Mac 在局域网内的
 *   Wi-Fi 地址，手机需与 Mac 连接同一网络。
 * - 开发者工具必须勾选「项目设置 → 本地设置」：
 *     ✅ 不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书
 * - USE_MOCK=true：未完成真实接入的通用模块继续走前端 stub。
 * - USE_REMINDER_MOCK=false：催票工作台默认走 pangu 真实业务接口，便于手工验收选举闭环；
 *   短信仍由后端 sms-provider-mode=mock 控制，不在小程序侧 mock 催票业务数据。
 * - FACE_AUTH_PROVIDER=wechat：L3 刷脸默认走微信原生核身能力，不再走前端 mock。
 */
const dev: EnvConfig = {
  API_BASE_URL: 'http://192.168.50.107:8080/pangu/api/v1',
  USE_MOCK: true,
  USE_REMINDER_MOCK: false,
  FACE_AUTH_PROVIDER: 'wechat',
  PHONE_AUTH_MODE: 'manual-dev',
  MANUAL_PHONE_LOGIN_CODE: '123456'
}

export default dev
