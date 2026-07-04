import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import { StatusChip, type Tone } from '@/components/common/StatusChip'
import {
  evaluateRepair,
  formatRepairPlace,
  isRepairClosed,
  listMyRepairs,
  REPAIR_STATUS_LABEL,
  type RepairStatus,
  type RepairWorkOrder
} from '@/lib/repair'
import { MiniappRichText } from '@/components/common/MiniappRichText'

const STATUS_TONE: Record<RepairStatus, Tone> = {
  SUBMITTED: 'neutral',
  PENDING_VERIFY: 'info',
  NEED_MANUAL_LOCATION: 'warning',
  VERIFIED: 'tech',
  ASSIGNED: 'primary',
  SURVEYING: 'info',
  PLAN_SUBMITTED: 'warning',
  GOVERNANCE_PENDING: 'warning',
  APPROVED: 'success',
  IN_PROGRESS: 'primary',
  PENDING_ACCEPTANCE: 'tech',
  RECTIFICATION_REQUIRED: 'danger',
  COMPLETED: 'success',
  EVALUATED: 'success',
  ARCHIVED: 'neutral',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  SUSPENDED: 'warning',
  ESCALATED: 'danger',
  REASSIGN_REQUIRED: 'warning',
  PLAN_REVISION_REQUIRED: 'warning',
  CHANGE_REVIEW_PENDING: 'warning',
  PAYMENT_EXCEPTION: 'danger',
  HANDOVER_LOCK: 'danger'
}

function fmtDate(value?: string | null): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(5, 16)
}

export default function OwnerRepairList() {
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<number | null>(null)

  async function reload() {
    setLoading(true)
    try {
      setItems(await listMyRepairs())
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '报修加载失败', icon: 'none' })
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

  async function doEvaluate(order: RepairWorkOrder) {
    try {
      const res = await Taro.showActionSheet({
        itemList: ['5分 满意', '4分 基本满意', '3分 一般']
      })
      const score = [5, 4, 3][res.tapIndex] ?? 5
      setActingId(order.workOrderId)
      await evaluateRepair(order.workOrderId, {
        satisfactionScore: score,
        comment: score >= 4 ? '业主确认完成' : '业主认为仍需关注'
      })
      Taro.showToast({ title: '评价已提交', icon: 'success' })
      await reload()
    } catch (e) {
      if (e instanceof Error && e.message.includes('cancel')) return
      Taro.showToast({ title: e instanceof Error ? e.message : '评价失败', icon: 'none' })
    } finally {
      setActingId(null)
    }
  }

  const activeCount = items.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length

  return (
    <View className="min-h-screen" style={{ backgroundColor: '#F4F6FA' }}>
      <View style={{ backgroundColor: '#1B4F9C', padding: '34rpx 36rpx 44rpx' }}>
        <Text style={{ color: '#FFFFFF', fontSize: '38rpx', fontWeight: 700, display: 'block' }}>
          我的报修
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: '24rpx', marginTop: '8rpx', display: 'block' }}>
          已提交 {items.length} 单，处理中 {activeCount} 单
        </Text>
      </View>

      <View style={{ padding: '0 32rpx', marginTop: '-24rpx' }}>
        <Button
          onClick={() => Taro.navigateTo({ url: '/pages/owner/repair-submit/index' })}
          style={{
            height: '92rpx',
            borderRadius: '20rpx',
            backgroundColor: '#FFFFFF',
            color: '#1B4F9C',
            fontSize: '30rpx',
            fontWeight: 700,
            boxShadow: '0 4rpx 18rpx rgba(20,60,120,0.08)'
          }}
        >
          提交报修
        </Button>
      </View>

      <ScrollView scrollY style={{ height: 'calc(100vh - 180rpx)' }}>
        <View style={{ padding: '24rpx 32rpx 160rpx' }}>
          {loading ? (
            <Text style={{ display: 'block', textAlign: 'center', color: '#8A93A2', padding: '48rpx 0' }}>
              加载中…
            </Text>
          ) : items.length === 0 ? (
            <View className="bg-white" style={{ padding: '64rpx 32rpx', borderRadius: '24rpx', textAlign: 'center' }}>
              <Text style={{ display: 'block', color: '#5A6677', fontSize: '28rpx' }}>
                暂无报修记录
              </Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '22rpx' }}>
              {items.map((order) => (
                <View
                  key={order.workOrderId}
                  className="bg-white"
                  style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
                >
                  <View className="flex items-start justify-between" style={{ gap: '20rpx' }}>
                    <View className="flex-1">
                      <Text style={{ display: 'block', fontSize: '30rpx', fontWeight: 700, color: '#1A2230' }}>
                        {order.title}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2', marginTop: '6rpx' }}>
                        {order.orderNo} · {fmtDate(order.createTime)}
                      </Text>
                    </View>
                    <StatusChip tone={STATUS_TONE[order.status]}>{REPAIR_STATUS_LABEL[order.status]}</StatusChip>
                  </View>
                  <View style={{ fontSize: '25rpx', color: '#5A6677', lineHeight: 1.6, marginTop: '18rpx' }}>
                    <MiniappRichText html={order.description} emptyText="未填写详细描述" />
                  </View>
                  <View className="flex items-center justify-between" style={{ marginTop: '20rpx' }}>
                    <Text style={{ color: '#5A6677', fontSize: '24rpx' }}>{formatRepairPlace(order)}</Text>
                    <Text style={{ color: order.fundGateBlocked ? '#A85F1F' : '#2E9E5B', fontSize: '24rpx' }}>
                      {order.fundGateBlocked ? '资金闸门关闭' : '资金闸门已打开'}
                    </Text>
                  </View>
                  {order.status === 'COMPLETED' && (
                    <Button
                      size="mini"
                      loading={actingId === order.workOrderId}
                      onClick={() => doEvaluate(order)}
                      style={{
                        marginTop: '22rpx',
                        backgroundColor: '#1B4F9C',
                        color: '#FFFFFF',
                        borderRadius: '14rpx'
                      }}
                    >
                      确认并评价
                    </Button>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
