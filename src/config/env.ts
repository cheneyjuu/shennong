/**
 * 环境配置入口。Taro 配置层按 TARO_APP_ENV 选择并注入唯一的 dev / preview / prod 配置。
 *
 * 未选中的环境不会进入客户端 bundle，上传前可据构建哨兵校验真实目标环境。
 *
 * USE_MOCK 控制 lib/* 的通用 mock 数据；单模块可用更细粒度开关覆盖。
 */
export interface EnvConfig {
  BUILD_TARGET: 'dev' | 'preview' | 'prod'
  BUILD_SENTINEL: string
  API_BASE_URL: string
  USE_MOCK: boolean
  USE_REMINDER_MOCK?: boolean
  /** camera-mock 仅验证开发期摄像头采集与测试回执，绝不授予 L3。 */
  FACE_AUTH_PROVIDER: 'camera-mock' | 'wechat' | 'tencent' | 'aliyun'
  /** 手机号登录通道：开发阶段默认手工输入；仅明确的正式发布构建使用微信授权。 */
  PHONE_AUTH_MODE: 'wechat' | 'manual-dev'
  /** 仅 manual-dev 使用，由后端开发环境 MockSmsVerificationStrategy 校验。 */
  MANUAL_PHONE_LOGIN_CODE?: string
}

declare const __PANGU_BUILD_ENV__: EnvConfig

const env: EnvConfig = __PANGU_BUILD_ENV__

// 编译产物保留唯一环境哨兵，上传校验据此确认真机不会误连局域网地址。
// eslint-disable-next-line no-console
console.log('[env] using', env.BUILD_TARGET.toUpperCase(), env.BUILD_SENTINEL, 'config:', env.API_BASE_URL)

export default env
