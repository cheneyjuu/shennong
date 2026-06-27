/**
 * 签名图存证——base64 上传 OSS + 哈希计算。
 *
 * 流程：前端 Canvas 导出 base64 → 计算 sha256 → 上传 OSS 拿 url → 投票请求带 signatureHash + signatureUrl。
 *
 * USE_MOCK=true 时不真传 OSS，返回 mock hash 与 url；
 * 待后端 PR-G 上线后切真实。
 */
import env from '@/config/env'
import { apiPost } from './api'

export interface SignatureUploadResult {
  signatureHash: string
  signatureUrl: string
}

/** 简易 sha256（小程序无 SubtleCrypto；mock 阶段够用，正式环境用 OSS 服务端算）。 */
function fakeHash(input: string): string {
  let h = 0
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) - h) + input.charCodeAt(i)
    h |= 0
  }
  return 'sha256-mock-' + Math.abs(h).toString(16).padStart(16, '0')
}

export async function uploadSignature(base64: string): Promise<SignatureUploadResult> {
  if (env.USE_MOCK) {
    await new Promise((r) => setTimeout(r, 600))
    return {
      signatureHash: fakeHash(base64),
      signatureUrl: `mock-oss://signatures/${Date.now()}.png`
    }
  }
  return apiPost<SignatureUploadResult>('/attestation/signature', { imageBase64: base64 })
}
