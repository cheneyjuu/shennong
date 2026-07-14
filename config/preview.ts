/** 关联业务：构建连接远程测试服务、启用手工模拟手机号的微信体验版。 */
export default {
  env: {
    NODE_ENV: '"production"',
    TARO_APP_ENV: '"preview"'
  },
  defineConstants: {},
  mini: {},
  h5: {
    optimization: { splitChunks: { name: false } }
  }
}
