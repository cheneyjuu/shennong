import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listMyRepairs } from '@/lib/repair'

const AUTH_LEVEL_META: Record<number, { color: string; bg: string; label: string }> = {
  3: { color: '#1B4F9C', bg: '#EAF1FB', label: 'L3 刷脸' },
  2: { color: '#2E9E5B', bg: '#E6F4EC', label: 'L2 实名' },
  1: { color: '#8A93A2', bg: '#F1F3F7', label: 'L1 注册' }
}

/**
 * 个人中心——对齐 shennong 设计稿 Profile.tsx。
 *
 * 布局：
 * 1. 蓝色头部：圆形头像（首字母）+ 姓名 + 认证徽章 + 小区/房产数
 * 2. 数据概览三列卡片（累计投票 / 名下房产 / 报修记录）
 * 3. 两个功能分组卡片（带 ChevronRight）：
 *    组1：我的房产、投票历史、报修单
 *    组2：消息中心、实名认证、设置
 * 4. 帮助 / 关于卡片
 * 5. 版本号 + 退出登录
 */
export default function OwnerProfile() {
  const user = useStore((s) => s.user)
  const clearSessionState = useStore((s) => s.clearSessionState)
  const authLevel = user?.auth_level ?? 1
  const authMeta = AUTH_LEVEL_META[authLevel] ?? AUTH_LEVEL_META[1]
  const propertyCount = 2 // mock 一户多房演示
  const unreadCount = 2 // mock 公告未读
  const [repairCount, setRepairCount] = useState(0)

  useDidShow(async () => {
    try {
      const repairs = await listMyRepairs()
      setRepairCount(repairs.length)
    } catch {
      setRepairCount(0)
    }
  })

  function logout() {
    Taro.showModal({
      title: '退出登录',
      content: '确认要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          clearSessionState()
          Taro.reLaunch({ url: '/pages/auth/login/index' })
        }
      }
    })
  }

  function toast(label: string) {
    Taro.showToast({ title: `${label} 敬请期待`, icon: 'none' })
  }

  const groups: { items: { icon: string; label: string; sub?: string; badge?: number; onClick: () => void }[] }[] = [
    {
      items: [
        {
          icon: '🏠',
          label: '我的房产',
          sub: `${propertyCount} 套`,
          onClick: () => Taro.navigateTo({ url: '/pages/owner/property-list/index' })
        },
        { icon: '📋', label: '我的投票历史', onClick: () => toast('投票历史') },
        { icon: '🔧', label: '我的报修单', badge: repairCount, onClick: () => Taro.navigateTo({ url: '/pages/owner/repair-list/index' }) }
      ]
    },
    {
      items: [
        { icon: '🔔', label: '消息中心', badge: unreadCount, onClick: () => toast('消息中心') },
        {
          icon: '🛡',
          label: '实名认证',
          sub: `L${authLevel}`,
          onClick: () =>
            authLevel < 3
              ? Taro.navigateTo({ url: '/pages/auth/auth-l3-face/index' })
              : toast('认证管理')
        },
        { icon: '⚙', label: '设置', onClick: () => toast('设置') }
      ]
    }
  ]

  return (
    <ScrollView
      scrollY
      className="min-h-screen"
      style={{ backgroundColor: '#F4F6FA', paddingBottom: '200rpx' }}
    >
      {/* 蓝色头部 */}
      <View style={{ backgroundColor: '#1B4F9C', paddingBottom: '48rpx' }}>
        <View
          className="flex items-center"
          style={{ gap: '24rpx', padding: '40rpx 40rpx 0' }}
        >
          <View
            className="flex items-center justify-center shrink-0"
            style={{
              width: '120rpx',
              height: '120rpx',
              borderRadius: '999rpx',
              backgroundColor: 'rgba(255,255,255,0.16)'
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: '48rpx', fontWeight: 700 }}>张</Text>
          </View>
          <View className="flex-1">
            <View className="flex items-center" style={{ gap: '16rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#FFFFFF' }}>张伟</Text>
              <View
                style={{
                  padding: '4rpx 12rpx',
                  borderRadius: '8rpx',
                  backgroundColor: 'rgba(255,255,255,0.18)'
                }}
              >
                <Text style={{ fontSize: '20rpx', color: '#FFFFFF', fontWeight: 600 }}>
                  {authMeta.label}
                </Text>
              </View>
            </View>
            <Text
              style={{
                fontSize: '26rpx',
                color: 'rgba(255,255,255,0.78)',
                marginTop: '8rpx',
                display: 'block'
              }}
            >
              盘古·和畅雅苑 · 名下 {propertyCount} 套房产
            </Text>
          </View>
        </View>
      </View>

      <View style={{ padding: '0 32rpx', marginTop: '-24rpx' }}>
        {/* 数据概览三列 */}
        <View
          className="flex bg-white"
          style={{ borderRadius: '24rpx', padding: '8rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
        >
          {[
            { n: '12', l: '累计投票' },
            { n: String(propertyCount), l: '名下房产' },
            { n: String(repairCount), l: '报修记录' }
          ].map((x, i) => (
            <View
              key={x.l}
              className="flex-1 flex flex-col items-center"
              style={{
                padding: '28rpx 0',
                borderLeft: i > 0 ? '1rpx solid #ECEEF2' : 'none'
              }}
            >
              <Text style={{ fontSize: '40rpx', fontWeight: 700, color: '#1A2230' }}>{x.n}</Text>
              <Text style={{ fontSize: '24rpx', color: '#5A6677', marginTop: '6rpx' }}>{x.l}</Text>
            </View>
          ))}
        </View>

        {/* 功能分组 */}
        {groups.map((g, gi) => (
          <View
            key={gi}
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '4rpx 32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            {g.items.map((it, i) => (
              <View
                key={it.label}
                className="flex items-center"
                onClick={it.onClick}
                style={{
                  gap: '20rpx',
                  padding: '28rpx 0',
                  borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
                }}
              >
                <Text style={{ fontSize: '40rpx' }}>{it.icon}</Text>
                <Text className="flex-1" style={{ fontSize: '30rpx', color: '#1A2230' }}>
                  {it.label}
                </Text>
                {it.badge ? (
                  <View
                    className="flex items-center justify-center"
                    style={{
                      minWidth: '36rpx',
                      height: '36rpx',
                      padding: '0 10rpx',
                      borderRadius: '999rpx',
                      backgroundColor: '#D14343'
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: '22rpx', fontWeight: 700 }}>
                      {it.badge}
                    </Text>
                  </View>
                ) : it.sub ? (
                  <Text style={{ fontSize: '26rpx', color: '#8A93A2' }}>{it.sub}</Text>
                ) : null}
                <Text style={{ fontSize: '32rpx', color: '#8A93A2' }}>›</Text>
              </View>
            ))}
          </View>
        ))}

        {/* 帮助 / 关于 */}
        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '4rpx 32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
          }}
        >
          {[
            { icon: '❓', label: '帮助与反馈' },
            { icon: '📄', label: '关于盘古·业主自治' }
          ].map((it, i) => (
            <View
              key={it.label}
              className="flex items-center"
              onClick={() => toast(it.label)}
              style={{
                gap: '20rpx',
                padding: '28rpx 0',
                borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
              }}
            >
              <Text style={{ fontSize: '36rpx' }}>{it.icon}</Text>
              <Text className="flex-1" style={{ fontSize: '30rpx', color: '#1A2230' }}>
                {it.label}
              </Text>
              <Text style={{ fontSize: '32rpx', color: '#8A93A2' }}>›</Text>
            </View>
          ))}
        </View>

        {/* 版本号 + 退出登录 */}
        <Text
          className="text-center"
          style={{
            display: 'block',
            fontSize: '22rpx',
            color: '#8A93A2',
            margin: '40rpx 0 24rpx'
          }}
        >
          盘古·业主自治 v0.1.0
        </Text>
        <Button
          onClick={logout}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: '#FFFFFF',
            color: '#D14343',
            fontSize: '30rpx',
            fontWeight: 600,
            lineHeight: '96rpx',
            marginBottom: '40rpx'
          }}
        >
          退出登录
        </Button>
      </View>
    </ScrollView>
  )
}
