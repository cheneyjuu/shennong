/**
 * 刷脸认证——生产环境调用微信原生实名刷脸，再把核身凭证提交给后端落库。
 *
 * 开发、体验环境的 camera-mock 会调用真机前置摄像头，仅提交服务端生成的测试
 * 会话凭证。前后端均不接收或存储人脸图片 / 视频，且该流程不得升级到 L3。
 */
import env from '@/config/env'
import { apiPost } from './api'

export interface FaceAuthContext {
  eligible: boolean
  realName?: string
  idCardNumber?: string
  maskedRealName?: string
  maskedIdCardNumber?: string
  reason?: string
  /** 后端创建的人脸核身会话参数；camera-mock 用它关联测试采集回执。 */
  provider?: string
  bizToken?: string
  providerUrl?: string
  expiresInSeconds?: number
}

export interface FaceAuthResult {
  verified: boolean
  /** 后端记录的核身或测试采集回执 id。 */
  attestationId: string
  /** 真实核身成功时升级后的认证等级。测试采集会返回原等级。 */
  newAuthLevel: number
  /** true 表示仅完成开发/体验环境的摄像头采集测试，不能作为 L3 核验。 */
  testOnly: boolean
  message?: string
}

interface ProviderFaceAuthRequest {
  provider: string
  providerRequestId: string
  providerResult?: string
}

interface WechatFaceVerifySuccess {
  errMsg?: string
  verifyResult?: string
  result?: string
}

type WechatFaceVerifyOptions = {
  name: string
  idCardNumber: string
  success?: (res: WechatFaceVerifySuccess) => void
  fail?: (err: { errMsg?: string }) => void
}

type WechatRuntime = {
  startFacialRecognitionVerify?: (options: WechatFaceVerifyOptions) => void
}

export async function loadFaceAuthContext(): Promise<FaceAuthContext> {
  return apiPost<FaceAuthContext>('/me/auth/face/context')
}

/** 开发、体验环境仅验证摄像头采集与服务端测试回执，绝不授予 L3。 */
export function isTestFaceAuthMode(): boolean {
  return env.FACE_AUTH_PROVIDER === 'camera-mock'
}

export async function submitFaceAuth(context: FaceAuthContext): Promise<FaceAuthResult> {
  if (!context.eligible) {
    throw new Error(context.reason || '当前登记身份暂不满足微信实名刷脸条件')
  }
  if (isTestFaceAuthMode()) {
    if (!context.bizToken) {
      throw new Error('测试摄像头会话已失效，请返回后重新进入认证页')
    }
    return apiPost<FaceAuthResult>('/me/auth/face', {
      provider: context.provider || 'TENCENT_FACEID',
      bizToken: context.bizToken
    })
  }
  if (env.FACE_AUTH_PROVIDER !== 'wechat') {
    throw new Error(`暂不支持 ${env.FACE_AUTH_PROVIDER} 刷脸 provider，请将 FACE_AUTH_PROVIDER 配置为 wechat`)
  }
  if (!context.realName || !context.idCardNumber) {
    throw new Error('当前账号缺少已登记姓名或身份证号，请联系居委会补录后再刷脸')
  }

  const providerRequest = await startWechatFaceVerify(context)
  return apiPost<FaceAuthResult>('/me/auth/face', providerRequest)
}

async function startWechatFaceVerify(context: FaceAuthContext): Promise<ProviderFaceAuthRequest> {
  const wxRuntime = (globalThis as { wx?: WechatRuntime }).wx
  if (!wxRuntime?.startFacialRecognitionVerify) {
    throw new Error('当前运行环境不支持微信刷脸核身，请在微信小程序真机或开发者工具中重试')
  }
  const { realName, idCardNumber } = context
  if (!realName || !idCardNumber) {
    throw new Error('当前账号缺少已登记姓名或身份证号，请联系居委会补录后再刷脸')
  }

  return new Promise((resolve, reject) => {
    wxRuntime.startFacialRecognitionVerify?.({
      name: realName,
      idCardNumber,
      success: (res) => {
        const verifyResult = res.verifyResult || res.result || res.errMsg || 'wechat-face-verified'
        resolve({
          provider: 'WECHAT',
          providerRequestId: buildProviderRequestId(),
          providerResult: verifyResult
        })
      },
      fail: (err) => {
        reject(new Error(err.errMsg || '微信刷脸核身未通过'))
      }
    })
  })
}

function buildProviderRequestId(): string {
  const nonce = Math.random().toString(36).slice(2, 10)
  return `wechat-face-${Date.now()}-${nonce}`
}
