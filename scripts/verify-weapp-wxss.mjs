/**
 * 关联业务：在小程序上传前阻断微信 WXSS 编译器无法解析的 Tailwind 转义重要级选择器。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const wxssPath = fileURLToPath(new URL('../dist/app.wxss', import.meta.url))
const wxss = await readFile(wxssPath, 'utf8')

if (/\.\\\\!/.test(wxss)) {
  throw new Error(
    '检测到 Tailwind 生成的转义重要级选择器。微信 WXSS 编译器不支持该选择器；请避免在 src 中出现“! + 工具类”形式的原始文本。'
  )
}
