// 关联业务：展示当前登录业主的实际会话资料与本人名下房产，禁止展示固定测试身份。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listMyRepairs } from '@/lib/repair'
import { listMyProperties } from '@/lib/owner-properties'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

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
 * 5. 版本号
 */
export default function OwnerProfile() {
  const user = useStore((s) => s.user)
  const authLevel = user?.auth_level ?? 1
  const authMeta = AUTH_LEVEL_META[authLevel] ?? AUTH_LEVEL_META[1]
  const [repairCount, setRepairCount] = useState(0)
  const [propertyCount, setPropertyCount] = useState(0)
  const [communityName, setCommunityName] = useState<string | null>(null)
  const displayName = user?.display_name?.trim() || '未实名用户'
  const avatarText = displayName.slice(0, 1)

  useDidShow(async () => {
    try {
      const [repairs, properties] = await Promise.all([listMyRepairs(), listMyProperties()])
      setRepairCount(repairs.length)
      setPropertyCount(properties.length)
      setCommunityName(properties[0]?.communityName ?? null)
    } catch {
      setRepairCount(0)
      setPropertyCount(0)
      setCommunityName(null)
    }
  })

  function toast(label: string) {
    Taro.showToast({ title: `${label} 敬请期待`, icon: 'none' })
  }

  const groups: { items: { icon: MiniIconName; label: string; sub?: string; badge?: number; onClick: () => void }[] }[] = [
    {
      items: [
        {
          icon: 'home',
          label: '我的房产',
          sub: `${propertyCount} 套`,
          onClick: () => Taro.navigateTo({ url: '/pages/owner/my-properties/index' })
        },
        { icon: 'file', label: '我的投票历史', onClick: () => Taro.navigateTo({ url: '/pages/owner/vote-history/index' }) },
        { icon: 'wrench', label: '我的报修单', badge: repairCount, onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' }) }
      ]
    },
    {
      items: [
        { icon: 'bell', label: '消息中心', onClick: () => Taro.navigateTo({ url: '/pages/owner/messages/index' }) },
        {
          icon: 'shield',
          label: '实名认证',
          sub: `L${authLevel}`,
          onClick: () => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })
        },
        { icon: 'settings', label: '设置', onClick: () => Taro.navigateTo({ url: '/pages/owner/settings/index' }) }
      ]
    }
  ]

  return (
    <ScrollView
      scrollY
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: '#F4F6FA', paddingBottom: '200rpx' }}
    >
      {/* 蓝色头部 */}
      <View style={{ backgroundColor: '#1B4F9C', paddingBottom: '48rpx' }}>
        <MockStatusBar light />
        <View
          className="flex items-center"
          style={{ gap: '24rpx', padding: '16rpx 40rpx 0' }}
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
            <Text style={{ color: '#FFFFFF', fontSize: '48rpx', fontWeight: 700 }}>{avatarText}</Text>
          </View>
          <View className="flex-1">
            <View className="flex items-center" style={{ gap: '16rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#FFFFFF' }}>{displayName}</Text>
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
              {communityName ? `${communityName} · 名下 ${propertyCount} 套房产` : '尚未绑定房产'}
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
            className={`motion-stagger motion-stagger-${gi + 1} bg-white`}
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
                className="motion-press flex items-center"
                onClick={it.onClick}
                style={{
                  gap: '20rpx',
                  padding: '28rpx 0',
                  borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
                }}
              >
                <MiniIcon name={it.icon} size={40} color="#1B4F9C" />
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
          className="motion-stagger motion-stagger-3 bg-white"
          style={{
            marginTop: '24rpx',
            padding: '4rpx 32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
          }}
        >
          {[
            { icon: 'help' as const, label: '帮助与反馈' },
            { icon: 'file' as const, label: '关于盘古·业主自治' }
          ].map((it, i) => (
            <View
              key={it.label}
              className="motion-press flex items-center"
              onClick={() => toast(it.label)}
              style={{
                gap: '20rpx',
                padding: '28rpx 0',
                borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
              }}
            >
              <MiniIcon name={it.icon} size={38} color="#5A6677" />
              <Text className="flex-1" style={{ fontSize: '30rpx', color: '#1A2230' }}>
                {it.label}
              </Text>
              <Text style={{ fontSize: '32rpx', color: '#8A93A2' }}>›</Text>
            </View>
          ))}
        </View>

        {/* 版本号 */}
        <Text
          className="text-center"
          style={{
            display: 'block',
            fontSize: '22rpx',
            color: '#8A93A2',
            margin: '40rpx 0 24rpx'
          }}
        >
          盘古·业主自治 v2.6.0
        </Text>
      </View>
    </ScrollView>
  )
}
