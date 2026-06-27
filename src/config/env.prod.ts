import type { EnvConfig } from './env'

/**
 * 生产环境配置（占位，待上线前替换为真实域名）。
 */
const prod: EnvConfig = {
  API_BASE_URL: 'https://api.pangu.example.com/pangu/api/v1',
  USE_MOCK: false,
  FACE_AUTH_PROVIDER: 'tencent'
}

export default prod
