/**
 * 关联业务：为业主启动页的本地小区场景图片提供 TypeScript 模块声明，确保小程序构建可识别静态视觉资产。
 */
declare module '*.jpg' {
  const source: string
  export default source
}
