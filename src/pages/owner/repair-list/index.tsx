import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import {
  formatRepairPlace,
  isRepairClosed,
  listMyRepairLocalDecisions,
  listMyRepairs,
  REPAIR_STATUS_LABEL,
  type RepairOwnerLocalDecision,
  type RepairWorkOrder
} from '@/lib/repair'
import {
  formatRepairDate,
  repairStep,
  REPAIR_STATUS_COLOR,
  REPAIR_STEPS
} from '@/lib/repair-view'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

export default function OwnerRepairList() {
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [localDecisions, setLocalDecisions] = useState<RepairOwnerLocalDecision[]>([])
  const [loading, setLoading] = useState(true)

  async function reload() {
    setLoading(true)
    try {
      const [repairs, decisions] = await Promise.all([listMyRepairs(), listMyRepairLocalDecisions()])
      setItems(repairs)
      setLocalDecisions(decisions)
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '报修加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  usePullDownRefresh(async () => {
    await reload()
    Taro.stopPullDownRefresh()
  })

  const activeCount = items.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length
  const pendingWorkOrderIds = new Set(localDecisions.map((decision) => decision.workOrderId))

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <View className="bg-white" style={{ position: 'sticky', top: 0, zIndex: 10 }}>
        <MockStatusBar />
        <View
          className="text-center"
          style={{ padding: '0 0 16rpx', fontSize: '34rpx', fontWeight: 600, color: '#1A2230' }}
        >
          <Text>报修服务</Text>
        </View>
      </View>

      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '24rpx 32rpx calc(220rpx + env(safe-area-inset-bottom))'
          }}
        >
          <Text style={{ display: 'block', fontSize: '24rpx', color: '#5A6677', margin: '0 8rpx 24rpx' }}>
            可查看本人的报修，以及名下房屋所在楼栋的公共维修
          </Text>

          {loading ? (
            <Text style={{ display: 'block', textAlign: 'center', color: '#8A93A2', padding: '48rpx 0' }}>
              加载中…
            </Text>
          ) : items.length === 0 ? (
            <View className="bg-white" style={{ padding: '64rpx 32rpx', borderRadius: '24rpx', textAlign: 'center' }}>
              <Text style={{ display: 'block', color: '#5A6677', fontSize: '28rpx' }}>暂无报修记录</Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '22rpx' }}>
              {items.map((order) => {
                const hasOnlineDecision = pendingWorkOrderIds.has(order.workOrderId)
                const statusColor = REPAIR_STATUS_COLOR[order.status]
                return (
                  <View
                    key={order.workOrderId}
                    className="bg-white"
                    hoverClass="repair-card-hover"
                    onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-detail/index?id=${order.workOrderId}` })}
                    style={{
                      padding: '28rpx',
                      borderRadius: '24rpx',
                      boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                    }}
                  >
                    <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
                      <Text
                        className="flex-1"
                        style={{ display: 'block', fontSize: '30rpx', fontWeight: 600, color: '#1A2230', lineHeight: 1.45 }}
                      >
                        {order.title}
                      </Text>
                      <View className="flex items-center" style={{ gap: '10rpx', flexShrink: 0 }}>
                        <Text style={{ fontSize: '24rpx', fontWeight: 600, color: statusColor }}>
                          {hasOnlineDecision ? '待我表决' : REPAIR_STATUS_LABEL[order.status]}
                        </Text>
                        <MiniIcon name="chevron-right" size={28} color="#A2ABB8" />
                      </View>
                    </View>

                    <View style={{ fontSize: '25rpx', color: '#5A6677', lineHeight: 1.6, marginTop: '18rpx' }}>
                      <MiniappRichText html={order.description} emptyText="未填写详细描述" />
                    </View>
                    <Text style={{ display: 'block', color: '#8A93A2', fontSize: '23rpx', marginTop: '16rpx' }}>
                      {formatRepairPlace(order)} · {order.orderNo} · {formatRepairDate(order.createTime)}
                    </Text>

                    <View className="flex items-center" style={{ marginTop: '28rpx' }}>
                      {REPAIR_STEPS.map((step, index) => {
                        const reached = index < repairStep(order.status)
                        return (
                          <View
                            key={step}
                            className="flex items-center"
                            style={{ flex: index < REPAIR_STEPS.length - 1 ? 1 : 'none' }}
                          >
                            <View className="flex flex-col items-center" style={{ width: 0 }}>
                              <View
                                className="flex items-center justify-center"
                                style={{
                                  width: '36rpx',
                                  height: '36rpx',
                                  borderRadius: '999rpx',
                                  backgroundColor: reached ? statusColor : '#ECEEF2'
                                }}
                              >
                                {reached && <MiniIcon name="check" size={22} color="#FFFFFF" />}
                              </View>
                              <Text
                                style={{
                                  fontSize: '20rpx',
                                  color: reached ? '#1A2230' : '#8A93A2',
                                  marginTop: '8rpx',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {step}
                              </Text>
                            </View>
                            {index < REPAIR_STEPS.length - 1 && (
                              <View
                                style={{
                                  flex: 1,
                                  height: '4rpx',
                                  margin: '0 4rpx 32rpx',
                                  backgroundColor: index < repairStep(order.status) - 1 ? statusColor : '#ECEEF2'
                                }}
                              />
                            )}
                          </View>
                        )
                      })}
                    </View>
                  </View>
                )
              })}
            </View>
          )}

          {!loading && items.length > 0 && (
            <Text style={{ display: 'block', marginTop: '22rpx', textAlign: 'center', fontSize: '22rpx', color: '#8A93A2' }}>
              共 {items.length} 单，处理中 {activeCount} 单
            </Text>
          )}
        </View>
      </ScrollView>

      <View
        onClick={() => Taro.navigateTo({ url: '/pages/owner/repair-submit/index' })}
        style={{
          position: 'fixed',
          right: '32rpx',
          bottom: 'calc(160rpx + env(safe-area-inset-bottom))',
          height: '92rpx',
          padding: '0 36rpx',
          borderRadius: '999rpx',
          backgroundColor: '#1B4F9C',
          boxShadow: '0 16rpx 40rpx -12rpx rgba(27,79,156,0.55)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12rpx',
          zIndex: 20
        }}
      >
        <MiniIcon name="plus" size={34} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontSize: '30rpx', fontWeight: 600 }}>发起报修</Text>
      </View>
    </View>
  )
}
