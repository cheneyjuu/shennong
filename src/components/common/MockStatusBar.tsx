// 关联业务：统一处理自定义导航页的系统状态栏与微信原生胶囊避让，保障业主可见导航不被平台控件遮挡。
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect } from 'react'

export default function MockStatusBar({ light = false }: { light?: boolean }) {
  const statusBarHeight = getStatusBarHeight()

  useEffect(() => {
    // 自定义导航已提供返回与消息入口，隐藏微信自动附加的“返回首页”圆形按钮，避免与页面操作重叠。
    void Taro.hideHomeButton().catch(() => undefined)
  }, [])

  return (
    <View
      style={{
        width: '100%',
        height: `${statusBarHeight}px`,
        flexShrink: 0,
        backgroundColor: light ? 'transparent' : 'transparent'
      }}
    />
  )
}

/**
 * 返回自定义导航内容相对微信右上角胶囊按钮的安全右侧内边距。
 * H5 和不支持该 API 的运行环境保留常规边距，保证页面仍可预览。
 */
export function getMiniProgramCapsuleRightInset(): string {
  try {
    const menuButton = Taro.getMenuButtonBoundingClientRect()
    const windowWidth = Taro.getSystemInfoSync().windowWidth
    if (menuButton.left > 0 && windowWidth > menuButton.left) {
      return `${Math.ceil(windowWidth - menuButton.left + 8)}px`
    }
  } catch {
    // 非微信运行环境没有原生胶囊按钮，使用通用 rpx 边距。
  }
  return '32rpx'
}

let cachedStatusBarHeight: number | null = null

function getStatusBarHeight(): number {
  if (cachedStatusBarHeight != null) return cachedStatusBarHeight
  try {
    const height = Taro.getSystemInfoSync().statusBarHeight
    cachedStatusBarHeight = typeof height === 'number' && height > 0 ? height : 44
  } catch {
    cachedStatusBarHeight = 44
  }
  return cachedStatusBarHeight
}
