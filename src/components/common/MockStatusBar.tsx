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
    const windowWidth = Taro.getWindowInfo().windowWidth
    if (menuButton.left > 0 && windowWidth > menuButton.left) {
      return `${Math.ceil(windowWidth - menuButton.left + 8)}px`
    }
  } catch {
    // 非微信运行环境没有原生胶囊按钮，使用通用 rpx 边距。
  }
  return '32rpx'
}

/**
 * 返回筛选条吸顶后需要避让的系统胶囊底部位置。
 * 吸顶内容必须位于胶囊下方，避免滚动后覆盖微信原生操作。
 */
export function getMiniProgramCapsuleBottomInset(): string {
  try {
    const menuButton = Taro.getMenuButtonBoundingClientRect()
    if (menuButton.bottom > 0) {
      return `${Math.ceil(menuButton.bottom + 6)}px`
    }
  } catch {
    // 非微信运行环境使用状态栏与常规导航高度组合兜底。
  }
  return `${getStatusBarHeight() + 48}px`
}

/**
 * 返回服务页蓝色标题背景完全滚出胶囊安全区所需的滚动距离。
 * 筛选条在此时补上品牌色背景，避免吸顶过程中出现一段突兀的浅色空隙。
 */
export function getServiceHeaderBackdropScrollThreshold(): number {
  try {
    const menuButton = Taro.getMenuButtonBoundingClientRect()
    const windowWidth = Taro.getWindowInfo().windowWidth
    const rpxScale = windowWidth > 0 ? windowWidth / 750 : 0.5
    const headerBottom = getStatusBarHeight() + (112 + 32) * rpxScale
    const stickyTop = menuButton.bottom > 0 ? menuButton.bottom + 6 : getStatusBarHeight() + 48
    return Math.max(0, Math.ceil(headerBottom - stickyTop))
  } catch {
    return 24
  }
}

let cachedStatusBarHeight: number | null = null

function getStatusBarHeight(): number {
  if (cachedStatusBarHeight != null) return cachedStatusBarHeight
  try {
    const height = Taro.getWindowInfo().statusBarHeight
    cachedStatusBarHeight = typeof height === 'number' && height > 0 ? height : 44
  } catch {
    cachedStatusBarHeight = 44
  }
  return cachedStatusBarHeight
}
