/**
 * 关联业务：上传体验版前确认手工手机号模拟入口已编译，且请求仍指向远程测试服务。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const profileBundlePath = fileURLToPath(new URL('../dist/pages/owner/profile/index.js', import.meta.url))
const commonBundlePath = fileURLToPath(new URL('../dist/common.js', import.meta.url))
const [profileBundle, commonBundle] = await Promise.all([
  readFile(profileBundlePath, 'utf8'),
  readFile(commonBundlePath, 'utf8')
])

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

if (!commonBundle.includes('https://pangu.iamedu.cn/pangu/api/v1')) {
  throw new Error('体验版未连接远程测试服务，禁止上传。')
}
