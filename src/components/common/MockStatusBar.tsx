import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'

export default function MockStatusBar({ light = false }: { light?: boolean }) {
  const statusBarHeight = getStatusBarHeight()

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
