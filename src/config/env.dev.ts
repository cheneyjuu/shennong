import type { EnvConfig } from './env'

/**
 * 开发环境配置。
 *
 * - API_BASE_URL：用 127.0.0.1 而非 localhost——微信开发者工具对 localhost
 *   主机名的解析在某些版本里有 bug，127.0.0.1 是更稳的写法。
 *   真机预览必须改为 ngrok 公网 HTTPS 地址（参考 README）。
 * - 开发者工具必须勾选「项目设置 → 本地设置」：
 *     ✅ 不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书
 * - USE_MOCK=true：催票 / 已投状态 / 我的责任田反查 / 刷脸 / 签名 OSS 上传都走 mock；
 *   待后端 PR-A~G 合并后逐条切 false。
 */
const dev: EnvConfig = {
  API_BASE_URL: 'http://127.0.0.1:8080/pangu/api/v1',
  USE_MOCK: true,
  FACE_AUTH_PROVIDER: 'mock'
}

export default dev
