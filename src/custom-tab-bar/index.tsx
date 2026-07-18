// 关联业务：业主在社区议事、维修和个人资料间高频切换时，提供清晰且可触达的主导航反馈。
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import {
  isOwnerTabIndex,
  OWNER_TAB_SELECTION_EVENT,
  syncOwnerTabSelection,
  type OwnerTabIndex
} from '@/lib/owner-tab'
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
    if (!cur) return -1
    const route = '/' + (cur.route || '')
    return TABS.findIndex((t) => t.pagePath === route)
  } catch {
    return -1
  }
}

export default function CustomTabBar() {
  const [active, setActive] = useState(() => Math.max(0, getCurrentTabIndex()))
  const user = useStore((state) => state.user)
  const ownerModalVisible = useStore((state) => state.ownerModalVisible)
  const activeIndex = active

  useDidShow(() => {
    const current = getCurrentTabIndex()
    if (current >= 0) setActive(current)
  })

  useEffect(() => {
    // 微信会缓存每个主页面的 TabBar 实例，统一事件会把所有缓存实例更新到当前页面索引。
    const syncActive = (index?: OwnerTabIndex) => {
      const current = typeof index === 'number' ? index : getCurrentTabIndex()
      if (isOwnerTabIndex(current)) setActive(current)
    }
    Taro.eventCenter.on(OWNER_TAB_SELECTION_EVENT, syncActive)
    return () => {
      Taro.eventCenter.off(OWNER_TAB_SELECTION_EVENT, syncActive)
    }
  }, [])

  function switchTo(item: TabItem, idx: number) {
    // 未授权用户仍可浏览首页；其余个人服务统一从“我的”底部授权入口进入，避免空 token 请求。
    const requireOwnerAuthorization = !user && idx !== 0
    const targetIndex = requireOwnerAuthorization ? TABS.length - 1 : idx
    const target = TABS[targetIndex]
    if (!target || !isOwnerTabIndex(targetIndex)) return

    if (targetIndex === activeIndex) {
      if (requireOwnerAuthorization) {
        Taro.eventCenter.trigger('owner:request-login')
      }
      return
    }
    setActive(targetIndex)
    // 在页面切换前同步全部缓存实例，避免目标页先显示旧高亮；目标页 useDidShow 会再次校准。
    syncOwnerTabSelection(targetIndex)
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
        paddingBottom: 'calc(12rpx + env(safe-area-inset-bottom))',
        backgroundColor: '#FFFFFF',
        borderTop: '1rpx solid #E1E7EF',
        boxShadow: '0 -8rpx 24rpx rgba(24, 42, 70, 0.04)',
        zIndex: 99
      }}
    >
      <View
        style={{
          display: 'flex',
          flexDirection: 'row',
          padding: '10rpx 16rpx 0'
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
                gap: '5rpx',
                minHeight: '94rpx',
                padding: '7rpx 0 3rpx'
              }}
            >
              <View
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '58rpx',
                  height: '50rpx',
                  borderRadius: '14rpx',
                  backgroundColor: on ? '#EAF1FB' : 'transparent'
                }}
              >
                <MiniIcon
                  name={t.icon}
                  size={42}
                  color={on ? '#1B4F9C' : '#8A93A2'}
                  stroke={on ? 3.6 : 2.8}
                />
              </View>
              <Text
                style={{
                  fontSize: '21rpx',
                  fontWeight: on ? 700 : 500,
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
