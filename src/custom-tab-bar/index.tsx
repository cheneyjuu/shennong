import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'

/**
 * 自定义 TabBar——对齐 shennong 设计稿 TabBar.tsx。
 *
 * 全部内联 style（不用 Tailwind className），原因：
 * - custom-tab-bar 是微信小程序约定的特殊组件路径，Taro Tailwind PostCSS 不一定覆盖到；
 * - 内联 style 在所有运行时都稳，且方便逐 token 对齐设计稿。
 */

interface TabItem {
  pagePath: string
  text: string
  icon: 'home' | 'vote' | 'wrench' | 'user'
}

const TABS: TabItem[] = [
  { pagePath: '/pages/owner/home/index', text: '首页', icon: 'home' },
  { pagePath: '/pages/owner/voting-list/index', text: '投票', icon: 'vote' },
  { pagePath: '/pages/owner/repair-list/index', text: '维修', icon: 'wrench' },
  { pagePath: '/pages/owner/profile/index', text: '我的', icon: 'user' }
]

function getCurrentTabIndex(): number {
  try {
    const pages = Taro.getCurrentPages()
    const cur = pages[pages.length - 1]
    if (!cur) return 0
    const route = '/' + (cur.route || '')
    const idx = TABS.findIndex((t) => t.pagePath === route)
    return idx >= 0 ? idx : 0
  } catch {
    return 0
  }
}

export default function CustomTabBar() {
  const [active, setActive] = useState(0)
  const currentActive = getCurrentTabIndex()
  const activeIndex = currentActive >= 0 ? currentActive : active

  useDidShow(() => {
    setActive(getCurrentTabIndex())
  })

  function switchTo(item: TabItem, idx: number) {
    if (idx === activeIndex) return
    setActive(idx)
    Taro.switchTab({ url: item.pagePath })
  }

  function renderIcon(kind: TabItem['icon'], activeIcon: boolean) {
    const color = activeIcon ? '#1B4F9C' : '#8A93A2'
    const fill = activeIcon ? '#EAF1FB' : 'transparent'
    const stroke = activeIcon ? '4rpx' : '3rpx'

    if (kind === 'home') {
      return (
        <View style={{ width: '46rpx', height: '46rpx', position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              left: '9rpx',
              top: '7rpx',
              width: '28rpx',
              height: '28rpx',
              borderLeft: `${stroke} solid ${color}`,
              borderTop: `${stroke} solid ${color}`,
              transform: 'rotate(45deg)',
              borderRadius: '3rpx',
              backgroundColor: fill
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '12rpx',
              top: '20rpx',
              width: '22rpx',
              height: '19rpx',
              border: `${stroke} solid ${color}`,
              borderTop: 'none',
              borderRadius: '2rpx',
              backgroundColor: fill
            }}
          />
        </View>
      )
    }

    if (kind === 'vote') {
      return (
        <View style={{ width: '46rpx', height: '46rpx', position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              left: '9rpx',
              top: '16rpx',
              width: '28rpx',
              height: '22rpx',
              border: `${stroke} solid ${color}`,
              borderRadius: '5rpx',
              backgroundColor: fill
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '15rpx',
              top: '8rpx',
              width: '16rpx',
              height: '12rpx',
              border: `${stroke} solid ${color}`,
              borderBottom: 'none',
              borderRadius: '4rpx 4rpx 0 0',
              transform: 'skew(-8deg)'
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '15rpx',
              top: '23rpx',
              width: '16rpx',
              height: stroke,
              backgroundColor: color,
              borderRadius: '999rpx'
            }}
          />
        </View>
      )
    }

    if (kind === 'wrench') {
      return (
        <View style={{ width: '46rpx', height: '46rpx', position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              left: '12rpx',
              top: '24rpx',
              width: '25rpx',
              height: stroke,
              borderRadius: '999rpx',
              backgroundColor: color,
              transform: 'rotate(-42deg)'
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '7rpx',
              top: '25rpx',
              width: '12rpx',
              height: '12rpx',
              border: `${stroke} solid ${color}`,
              borderRadius: '3rpx',
              backgroundColor: fill,
              transform: 'rotate(45deg)'
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '28rpx',
              top: '7rpx',
              width: '12rpx',
              height: '12rpx',
              border: `${stroke} solid ${color}`,
              borderRadius: '999rpx',
              borderRightColor: 'transparent',
              backgroundColor: fill
            }}
          />
        </View>
      )
    }

    return (
      <View style={{ width: '46rpx', height: '46rpx', position: 'relative' }}>
        <View
          style={{
            position: 'absolute',
            left: '14rpx',
            top: '7rpx',
            width: '18rpx',
            height: '18rpx',
            borderRadius: '999rpx',
            border: `${stroke} solid ${color}`,
            backgroundColor: fill
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: '9rpx',
            top: '27rpx',
            width: '28rpx',
            height: '14rpx',
            borderRadius: '18rpx 18rpx 4rpx 4rpx',
            border: `${stroke} solid ${color}`,
            backgroundColor: fill
          }}
        />
      </View>
    )
  }

  return (
    <View
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        paddingBottom: '44rpx',
        backgroundColor: 'rgba(255,255,255,0.96)',
        borderTop: '1rpx solid #ECEEF2',
        zIndex: 99
      }}
    >
      <View
        style={{
          display: 'flex',
          flexDirection: 'row',
          padding: '12rpx 16rpx 0'
        }}
      >
        {TABS.map((t, i) => {
          const on = i === activeIndex
          return (
            <View
              key={t.pagePath}
              onClick={() => switchTo(t, i)}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6rpx',
                padding: '8rpx 0'
              }}
            >
              <View
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '56rpx',
                  height: '56rpx'
                }}
              >
                {renderIcon(t.icon, on)}
              </View>
              <Text
                style={{
                  fontSize: '22rpx',
                  fontWeight: on ? 600 : 400,
                  color: on ? '#1B4F9C' : '#8A93A2'
                }}
              >
                {t.text}
              </Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}
