/**
 * 关联业务：上传前确认小程序 bundle 只包含目标环境，防止体验版或正式版误连开发机局域网地址。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const target = process.argv[2]
const expectations = {
  dev: {
    sentinel: '__PANGU_BUILD_DEV__',
    baseUrl: 'http://192.168.50.107:8080/pangu/api/v1'
  },
  preview: {
    sentinel: '__PANGU_BUILD_PREVIEW__',
    baseUrl: 'https://pangu.iamedu.cn/pangu/api/v1'
  },
  prod: {
    sentinel: '__PANGU_BUILD_PROD__',
    baseUrl: 'https://pangu.iamedu.cn/pangu/api/v1'
  }
}

const expected = expectations[target]
if (!expected) {
  throw new Error(`未知构建目标：${target ?? '<missing>'}`)
}

const commonBundlePath = fileURLToPath(new URL('../dist/common.js', import.meta.url))
const commonBundle = await readFile(commonBundlePath, 'utf8')
const sentinels = Object.values(expectations).map((item) => item.sentinel)
const presentSentinels = sentinels.filter((sentinel) => commonBundle.includes(sentinel))

if (presentSentinels.length !== 1 || presentSentinels[0] !== expected.sentinel) {
  throw new Error(
    `构建环境不匹配：期望 ${expected.sentinel}，实际 ${presentSentinels.join(', ') || '<none>'}`
  )
}

if (!commonBundle.includes(expected.baseUrl)) {
  throw new Error(`构建未包含目标 API 地址：${expected.baseUrl}`)
}

if (target !== 'dev' && commonBundle.includes('http://192.168.50.107:8080/pangu/api/v1')) {
  throw new Error('可发布制品混入开发机局域网 API 地址，禁止上传。')
}
