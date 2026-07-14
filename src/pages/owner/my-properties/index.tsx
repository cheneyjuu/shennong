// 关联业务：业主查看名下房产、当前表决身份与代理资格，并可进入房产绑定流程。
import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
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

export default function MyProperties() {
  const activeOpid = useStore((s) => s.activeOpid)
  const [items, setItems] = useState<OwnerProperty[]>([])
  const [loading, setLoading] = useState(true)

  function goBindProperty() {
    Taro.navigateTo({ url: '/pages/owner/property-bind/index' })
  }

  useDidShow(async () => {
    setLoading(true)
    try {
      // "我的房产"是自然人资产总览，不能被当前小区 JWT 上下文截断。
      setItems(await listMyPropertyPortfolio())
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  return (
    <View
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: '#F4F6FA'
      }}
    >
      <OwnerNavHeader title="我的房产" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(48rpx + env(safe-area-inset-bottom))' }}>
          {loading ? (
            <View className="text-center" style={{ padding: '120rpx 0' }}>
              <Text style={{ color: '#8A93A2' }}>加载中...</Text>
            </View>
          ) : items.length === 0 ? (
            <View className="text-center" style={{ padding: '120rpx 0' }}>
              <View className="flex justify-center">
                <MiniIcon name="home" size={80} color="#8A93A2" />
              </View>
              <Text style={{ display: 'block', color: '#8A93A2', marginTop: '24rpx' }}>
                您当前未关联任何房产
              </Text>
              <Button
                onClick={goBindProperty}
                style={{
                  marginTop: '40rpx',
                  height: '88rpx',
                  lineHeight: '88rpx',
                  borderRadius: '16rpx',
                  backgroundColor: '#1B4F9C',
                  color: '#FFFFFF',
                  fontSize: '28rpx',
                  fontWeight: 600
                }}
              >
                绑定房产
              </Button>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '24rpx' }}>
              {items.map((p) => {
                const current = p.opid === activeOpid
                return (
                  <View
                    key={p.opid}
                    className="bg-white"
                    style={{
                      padding: '32rpx',
                      borderRadius: '24rpx',
                      boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
                    }}
                  >
                    <View className="flex" style={{ gap: '24rpx', alignItems: 'flex-start' }}>
                      <View
                        className="flex items-center justify-center shrink-0"
                        style={{
                          width: '92rpx',
                          height: '92rpx',
                          borderRadius: '24rpx',
                          backgroundColor: '#EAF1FB'
                        }}
                      >
                        <MiniIcon name="home" size={44} color="#1B4F9C" />
                      </View>
                      <View className="flex-1" style={{ minWidth: 0 }}>
                        <View className="flex items-center" style={{ gap: '16rpx' }}>
                          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
                            {ownerPropertyTitle(p)}
                          </Text>
                          {current && (
                            <View
                              style={{
                                padding: '2rpx 12rpx',
                                borderRadius: '8rpx',
                                backgroundColor: '#EAF1FB'
                              }}
                            >
                              <Text style={{ fontSize: '20rpx', color: '#1B4F9C', fontWeight: 600 }}>
                                当前
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text
                          style={{
                            display: 'block',
                            fontSize: '24rpx',
                            color: '#5A6677',
                            marginTop: '6rpx'
                          }}
                        >
                          {ownerPropertyCommunity(p)}
                        </Text>
                        <View
                          className="flex"
                          style={{
                            gap: '32rpx',
                            marginTop: '20rpx',
                            paddingTop: '20rpx',
                            borderTop: '1rpx solid #ECEEF2'
                          }}
                        >
                          <View className="flex-1" style={{ minWidth: 0 }}>
                            <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2' }}>
                              专有面积
                            </Text>
                            <Text
                              style={{
                                display: 'block',
                                fontSize: '28rpx',
                                fontWeight: 600,
                                color: '#1A2230',
                                lineHeight: '36rpx',
                                marginTop: '4rpx'
                              }}
                            >
                              {p.buildAreaSqm} ㎡
                            </Text>
                          </View>
                          <View className="flex-1" style={{ minWidth: 0 }}>
                            <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2' }}>
                              表决代理
                            </Text>
                            {p.isVotingDelegate === 1 ? (
                              <View
                                className="flex items-center"
                                style={{ gap: '4rpx', minHeight: '36rpx', marginTop: '4rpx' }}
                              >
                                <MiniIcon name="check" size={26} color="#E08A1E" stroke={3} />
                                <Text
                                  style={{
                                    fontSize: '28rpx',
                                    fontWeight: 600,
                                    color: '#E08A1E',
                                    lineHeight: '36rpx'
                                  }}
                                >
                                  已委托代理
                                </Text>
                              </View>
                            ) : (
                              <Text
                                style={{
                                  display: 'block',
                                  fontSize: '28rpx',
                                  fontWeight: 600,
                                  color: '#1A2230',
                                  lineHeight: '36rpx',
                                  marginTop: '4rpx'
                                }}
                              >
                                本人表决
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                )
              })}

              <View
                className="bg-white flex items-center justify-center"
                onClick={goBindProperty}
                style={{
                  padding: '32rpx',
                  borderRadius: '24rpx',
                  boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
              }}
            >
                <MiniIcon name="plus" size={28} color="#1B4F9C" stroke={3} />
                <Text style={{ color: '#1B4F9C', fontSize: '28rpx', fontWeight: 600, marginLeft: '8rpx' }}>
                  添加 / 认领房产
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
