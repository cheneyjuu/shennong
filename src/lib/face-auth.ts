/**
 * 刷脸认证——前端调后端代理云厂商（腾讯云慧眼 / 阿里云实人认证）。
 *
 * 流程：前端拍人脸视频 → 上传 base64 → 后端转给云厂商 → 返回 attestationId + verified=true/false。
 *
 * USE_MOCK=true 时不真采集，直接返回 mock 通过（前端流程完整可跑通）。
 * 待后端 PR-F 接入真实云厂商后切 USE_MOCK=false。
 */
import env from '@/config/env'
import { apiPost } from './api'

export interface FaceAuthRequest {
  /** 拍摄的视频或图像 base64（去掉 data:image/jpeg;base64, 前缀） */
  imageBase64: string
}

export interface FaceAuthResult {
  verified: boolean
  /** 云厂商返回的核身凭证 id，用于后续法律存证溯源 */
  attestationId: string
  /** 升级后的认证等级，成功通常返回 3（L3 刷脸过） */
  newAuthLevel: number
}

export async function submitFaceAuth(req: FaceAuthRequest): Promise<FaceAuthResult> {
  if (env.USE_MOCK) {
    // mock：模拟 1.2s 后端处理延迟
    await new Promise((r) => setTimeout(r, 1200))
    return {
      verified: true,
      attestationId: `mock-attest-${Date.now()}`,
      newAuthLevel: 3
    }
  }
  return apiPost<FaceAuthResult>('/me/auth/face', req)
}
