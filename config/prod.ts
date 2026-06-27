export default {
  env: {
    NODE_ENV: '"production"',
    TARO_APP_ENV: '"prod"'
  },
  defineConstants: {},
  mini: {},
  h5: {
    optimization: { splitChunks: { name: false } }
  }
}
