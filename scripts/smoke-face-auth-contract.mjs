import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8')
}

function assertIncludes(file, content, expected) {
  if (!content.includes(expected)) {
    throw new Error(`${file} missing expected snippet: ${expected}`)
  }
}

function assertNotIncludes(file, content, forbidden) {
  if (content.includes(forbidden)) {
    throw new Error(`${file} still contains forbidden mock snippet: ${forbidden}`)
  }
}

const files = {
  envDev: 'src/config/env.dev.ts',
  envPreview: 'src/config/env.preview.ts',
  envProd: 'src/config/env.prod.ts',
  faceAuth: 'src/lib/face-auth.ts',
  page: 'src/pages/auth/auth-l3-face/index.tsx'
}

const envDev = read(files.envDev)
const envPreview = read(files.envPreview)
const envProd = read(files.envProd)
const faceAuth = read(files.faceAuth)
const page = read(files.page)

assertIncludes(files.envDev, envDev, "FACE_AUTH_PROVIDER: 'camera-mock'")
assertIncludes(files.envPreview, envPreview, "FACE_AUTH_PROVIDER: 'camera-mock'")
assertIncludes(files.envProd, envProd, "FACE_AUTH_PROVIDER: 'wechat'")
assertIncludes(files.faceAuth, faceAuth, 'startFacialRecognitionVerify')
assertIncludes(files.faceAuth, faceAuth, "provider: 'WECHAT'")
assertIncludes(files.faceAuth, faceAuth, "apiPost<FaceAuthContext>('/me/auth/face/context'")
assertIncludes(files.faceAuth, faceAuth, "apiPost<FaceAuthResult>('/me/auth/face'")
assertIncludes(files.faceAuth, faceAuth, 'isTestFaceAuthMode')
assertIncludes(files.page, page, 'loadFaceAuthContext')
assertIncludes(files.page, page, 'submitFaceAuth(context)')
assertIncludes(files.page, page, '<Camera')
assertIncludes(files.page, page, 'Taro.createCameraContext')
assertIncludes(files.page, page, 'testCaptureComplete')
assertIncludes(files.page, page, 'saveSession({')

for (const [file, content] of Object.entries({
  [files.faceAuth]: faceAuth,
  [files.page]: page
})) {
  assertNotIncludes(file, content, 'mock-base64')
  assertNotIncludes(file, content, 'mock-attest-')
  assertNotIncludes(file, content, 'newAuthLevel: 3')
  assertNotIncludes(file, content, 'MVP 走 mock')
  assertNotIncludes(file, content, '待后端 PR-F')
  assertNotIncludes(file, content, '请输入身份证')
  assertNotIncludes(file, content, '请输入身份证姓名')
}

console.log('[face-auth-smoke] contract ok: camera test capture records only a non-L3 test receipt; production keeps native verification')
