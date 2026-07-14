// 关联业务：业主在切换小区后明确选择对应房产，确保投票等权利仍以该房产的专有面积身份计算。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import {
  listMyPropertyPortfolio,
  ownerPropertyCommunity,
  ownerPropertyTitle,
  type OwnerProperty
} from '@/lib/owner-properties'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

/**
 * 切换房产身份——对齐 shennong 设计稿 IdentitySwitch.tsx。
 *
 * 布局：
 * 1. 顶部说明文字「您名下共有 N 套房产...」
 * 2. 房产卡列表：每卡左侧蓝色 Home 图标 + 楼栋房号 + 表决代理徽章 + 小区信息
 *    选中态：蓝色边框 + 右侧蓝色圆形勾选
 */
export default function PropertyList() {
  const router = useRouter()
  const activeOpid = useStore((s) => s.activeOpid)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const [items, setItems] = useState<OwnerProperty[]>([])
  const [loading, setLoading] = useState(true)
  const tenantId = Number(router.params.tenantId)
  const scopedToCommunity = Number.isSafeInteger(tenantId) && tenantId > 0
  const visibleItems = scopedToCommunity ? items.filter((item) => item.tenantId === tenantId) : items
  const scopedCommunityName = visibleItems[0] ? ownerPropertyCommunity(visibleItems[0]) : ''

  useDidShow(async () => {
    setLoading(true)
    try {
      // 房产身份列表允许按路由筛选小区，但基础数据必须覆盖本人全部已绑定小区。
      setItems(await listMyPropertyPortfolio())
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title={scopedToCommunity ? '选择本小区房产' : '切换房产身份'} />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '0 32rpx 48rpx' }}>
          <Text
            style={{
              display: 'block',
              fontSize: '26rpx',
              color: '#5A6677',
              margin: '24rpx 8rpx 32rpx',
              lineHeight: 1.6
            }}
          >
            {scopedToCommunity ? (
              `${scopedCommunityName} 下共有 ${visibleItems.length} 套房产，请确认本次进入小区的房产。`
            ) : (
              <>
                您名下共有 {items.length} 套房产。投票时将以当前选中房产的
                <Text style={{ color: '#1A2230', fontWeight: 600 }}>专有面积</Text>
                参与表决，请确认当前活跃房产。
              </>
            )}
          </Text>

          {loading ? (
            <View className="text-center" style={{ padding: '120rpx 0' }}>
              <Text style={{ color: '#8A93A2' }}>加载中…</Text>
            </View>
          ) : visibleItems.length === 0 ? (
            <View className="text-center" style={{ padding: '120rpx 0' }}>
              <View className="flex justify-center">
                <MiniIcon name="home" size={80} color="#8A93A2" />
              </View>
              <Text style={{ display: 'block', color: '#8A93A2', marginTop: '24rpx' }}>
                您当前未关联任何房产
              </Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '24rpx' }}>
              {visibleItems.map((p) => {
                const active = p.opid === activeOpid
                const title = ownerPropertyTitle(p)
                return (
                  <View
                    key={p.opid}
                    onClick={() => {
                      setActiveOpid(p.opid)
                      Taro.showToast({ title: `已切换至 ${title}`, icon: 'success' })
                      setTimeout(() => Taro.navigateBack(), 350)
                    }}
                    className="bg-white"
                    style={{
                      padding: '32rpx',
                      borderRadius: '24rpx',
                      border: active ? '3rpx solid #1B4F9C' : '3rpx solid transparent',
                      boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                    }}
                  >
                    <View className="flex items-center" style={{ gap: '20rpx' }}>
                      <View
                        className="flex items-center justify-center shrink-0"
                        style={{
                          width: '88rpx',
                          height: '88rpx',
                          borderRadius: '24rpx',
                          backgroundColor: '#EAF1FB'
                        }}
                      >
                        <MiniIcon name="home" size={44} color="#1B4F9C" />
                      </View>
                      <View className="flex-1" style={{ minWidth: 0 }}>
                        <View className="flex items-center" style={{ gap: '16rpx' }}>
                          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
                            {title}
                          </Text>
                          {p.isVotingDelegate === 1 && (
                            <View
                              style={{
                                padding: '2rpx 12rpx',
                                borderRadius: '6rpx',
                                backgroundColor: '#FBF1E2'
                              }}
                            >
                              <View className="flex items-center" style={{ gap: '2rpx' }}>
                                <MiniIcon name="check" size={18} color="#E08A1E" stroke={3} />
                                <Text style={{ fontSize: '20rpx', color: '#E08A1E', fontWeight: 600 }}>
                                  表决代理
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>
                        <Text
                          style={{
                            fontSize: '24rpx',
                            color: '#5A6677',
                            marginTop: '8rpx',
                            display: 'block'
                          }}
                        >
                          {ownerPropertyCommunity(p)} · 专有面积 {p.buildAreaSqm} ㎡
                          {p.isJointOwnership === 1 ? ' · 共有' : ''}
                        </Text>
                      </View>
                      {active && (
                        <View
                          className="flex items-center justify-center shrink-0"
                          style={{
                            width: '44rpx',
                            height: '44rpx',
                            borderRadius: '999rpx',
                            backgroundColor: '#1B4F9C'
                          }}
                        >
                          <MiniIcon name="check" size={28} color="#FFFFFF" stroke={4} />
                        </View>
                      )}
                    </View>
                  </View>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
