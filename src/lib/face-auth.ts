/**
 * 刷脸认证——小程序端调用微信原生实名刷脸，再把核身凭证提交给后端落库。
 *
 * 流程：wx.startFacialRecognitionVerify → 后端记录 providerRequestId/providerResult →
 * c_user.auth_level 升级到 L3。前后端均不接收或存储人脸图片 / 视频。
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
}

export interface FaceAuthResult {
  verified: boolean
  /** 后端记录的核身凭证 id，用于后续法律存证溯源 */
  attestationId: string
  /** 升级后的认证等级，成功通常返回 3（L3 刷脸过） */
  newAuthLevel: number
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

export async function submitFaceAuth(context: FaceAuthContext): Promise<FaceAuthResult> {
  if (env.FACE_AUTH_PROVIDER === 'mock') {
    // mock：模拟 1.2s 后端处理延迟
    await new Promise((r) => setTimeout(r, 1200))
    return {
      verified: true,
      attestationId: `mock-attest-${Date.now()}`,
      newAuthLevel: 3
    }
  }
  if (env.FACE_AUTH_PROVIDER !== 'wechat') {
    throw new Error(`暂不支持 ${env.FACE_AUTH_PROVIDER} 刷脸 provider，请将 FACE_AUTH_PROVIDER 配置为 wechat`)
  }
  if (!context.eligible) {
    throw new Error(context.reason || '当前登记身份暂不满足微信实名刷脸条件')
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
