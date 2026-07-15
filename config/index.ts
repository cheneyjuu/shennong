// 关联业务：为开发、体验和正式小程序构建注入唯一且可验证的后端环境配置。
import path from 'path'
import devEnv from '../src/config/env.dev'
import previewEnv from '../src/config/env.preview'
import prodEnv from '../src/config/env.prod'

const requestedTarget = process.env.TARO_APP_ENV
const buildTarget = requestedTarget === 'preview' ? 'preview' : requestedTarget === 'prod' ? 'prod' : 'dev'
const buildEnv = buildTarget === 'preview' ? previewEnv : buildTarget === 'prod' ? prodEnv : devEnv

const config = {
  projectName: 'shennong-app',
  date: '2026-6-24',
  designWidth: 750,
  deviceRatio: {
    640: 2.34 / 2,
    750: 1,
    828: 1.81 / 2,
    375: 2 / 1
  },
  sourceRoot: 'src',
  outputRoot: 'dist',
  alias: {
    '@': path.resolve(__dirname, '..', 'src')
  },
  plugins: [],
  // 只把当前目标环境注入客户端，避免未选中的局域网地址混入可发布制品。
  defineConstants: {
    __PANGU_BUILD_ENV__: JSON.stringify(buildEnv)
  },
  copy: {
    patterns: [],
    options: {}
  },
  framework: 'react',
  compiler: {
    type: 'webpack5',
    prebundle: { enable: false }
  },
  cache: { enable: false },
  mini: {
    postcss: {
      pxtransform: { enable: true, config: {} },
      url: { enable: true, config: { limit: 1024 } },
      cssModules: { enable: false, config: { namingPattern: 'module', generateScopedName: '[name]__[local]___[hash:base64:5]' } }
    },
    miniCssExtractPluginOption: {
      ignoreOrder: true
    },
    postcssOptions: ['tailwindcss', 'autoprefixer']
  },
  h5: {
    publicPath: '/',
    staticDirectory: 'static',
    postcss: {
      autoprefixer: { enable: true, config: {} },
      cssModules: { enable: false, config: { namingPattern: 'module', generateScopedName: '[name]__[local]___[hash:base64:5]' } }
    }
  },
  rn: {
    appName: 'shennongApp',
    postcss: { cssModules: { enable: false } }
  }
}

export default function (merge: any) {
  if (process.env.TARO_APP_ENV === 'preview') {
    return merge({}, config, require('./preview').default)
  }
  if (process.env.NODE_ENV === 'development') {
    return merge({}, config, require('./dev').default)
  }
  return merge({}, config, require('./prod').default)
}
