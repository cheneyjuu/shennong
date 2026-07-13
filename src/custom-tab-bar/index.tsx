// 关联业务：业主在社区议事、维修和个人资料间高频切换时，提供清晰且可触达的主导航反馈。
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import useStore from '@/lib/store'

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
  icon: Extract<MiniIconName, 'home' | 'vote' | 'wrench' | 'user'>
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
  const user = useStore((state) => state.user)
  const ownerModalVisible = useStore((state) => state.ownerModalVisible)
  const currentActive = getCurrentTabIndex()
  const activeIndex = currentActive >= 0 ? currentActive : active

  useDidShow(() => {
    setActive(getCurrentTabIndex())
  })

  function switchTo(item: TabItem, idx: number) {
    // 未授权用户仍可浏览首页；其余个人服务统一从“我的”底部授权入口进入，避免空 token 请求。
    const requireOwnerAuthorization = !user && idx !== 0
    const targetIndex = requireOwnerAuthorization ? TABS.length - 1 : idx
    const target = TABS[targetIndex]
    if (!target) return

    if (targetIndex === activeIndex) {
      if (requireOwnerAuthorization) {
        Taro.eventCenter.trigger('owner:request-login')
      }
      return
    }
    setActive(targetIndex)
    Taro.switchTab({ url: target.pagePath })
      .then(() => {
        if (requireOwnerAuthorization) {
          Taro.eventCenter.trigger('owner:request-login')
        }
      })
      .catch(() => undefined)
  }

  return (
    <View
      style={{
        position: 'fixed',
        display: ownerModalVisible ? 'none' : 'block',
        bottom: 0,
        left: 0,
        right: 0,
        paddingBottom: 'calc(14rpx + env(safe-area-inset-bottom))',
        backgroundColor: 'rgba(255,255,255,0.96)',
        borderTop: '1rpx solid #ECEEF2',
        boxShadow: '0 -10rpx 30rpx rgba(23, 61, 114, 0.05)',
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
              className={`motion-tab-item${on ? ' is-active' : ''}`}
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
                  width: '64rpx',
                  height: '56rpx',
                  borderRadius: '18rpx',
                  backgroundColor: on ? '#EAF1FB' : 'transparent'
                }}
              >
                <MiniIcon
                  name={t.icon}
                  size={46}
                  color={on ? '#1B4F9C' : '#8A93A2'}
                  stroke={on ? 4 : 3}
                />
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
