/**
 * 关联业务：上传体验版前确认手工手机号模拟入口已编译；目标环境由统一构建校验负责。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const profileBundlePath = fileURLToPath(new URL('../dist/pages/owner/profile/index.js', import.meta.url))
const profileBundle = await readFile(profileBundlePath, 'utf8')

function unicodeEscaped(value) {
  return Array.from(value, (character) => {
    const codePoint = character.codePointAt(0)
    return codePoint != null && codePoint > 127
      ? `\\u${codePoint.toString(16).padStart(4, '0')}`
      : character
  }).join('')
}

for (const marker of ['开发测试手机号', '确认手机号并登录']) {
  if (!profileBundle.includes(marker) && !profileBundle.includes(unicodeEscaped(marker))) {
    throw new Error(`业主体验版缺少 ${marker}，禁止上传。`)
  }
}
