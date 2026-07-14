/**
 * 关联业务：上传前确认“我的”页面同时编译了微信隐私同意与手机号授权事件，避免真机授权链被静默截断。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const profileBundlePath = fileURLToPath(new URL('../dist/pages/owner/profile/index.js', import.meta.url))
const profileBundle = await readFile(profileBundlePath, 'utf8')

const requiredBindings = [
  'getPhoneNumber|agreePrivacyAuthorization',
  'onGetPhoneNumber',
  'onAgreePrivacyAuthorization'
]

for (const binding of requiredBindings) {
  if (!profileBundle.includes(binding)) {
    throw new Error(`业主微信手机号授权生产包缺少 ${binding}，禁止上传。`)
  }
}
