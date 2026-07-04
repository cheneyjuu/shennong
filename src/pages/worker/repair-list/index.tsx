import { View, Text, ScrollView, Button, Input, Textarea } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import { StatusChip, type Tone } from '@/components/common/StatusChip'
import {
  formatRepairPlace,
  listRepairEvents,
  pageRepairWorkOrders,
  repairAction,
  REPAIR_STATUS_LABEL,
  type RepairEvent,
  type RepairStatus,
  type RepairWorkOrder
} from '@/lib/repair'
import useStore from '@/lib/store'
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

export default function WorkerRepairList() {
  const canRead = useStore((s) => s.hasPermission('repair:workorder:read'))
  const canField = useStore((s) => s.hasPermission('repair:workorder:field'))
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [events, setEvents] = useState<RepairEvent[]>([])
  const [selected, setSelected] = useState<RepairWorkOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [locationBuildingId, setLocationBuildingId] = useState('')
  const [locationText, setLocationText] = useState('')
  const [surveySummary, setSurveySummary] = useState('')
  const [planBudget, setPlanBudget] = useState('600')
  const [fundSource, setFundSource] = useState('PROPERTY_INTERNAL')

  async function reload(keepId?: number) {
    if (!canRead) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const page = await pageRepairWorkOrders({ page: 1, size: 50 })
      setItems(page.items)
      const next = page.items.find((item) => item.workOrderId === (keepId ?? selected?.workOrderId)) ?? page.items[0] ?? null
      setSelected(next)
      if (next) {
        applySelected(next)
        setEvents(await listRepairEvents(next.workOrderId))
      } else {
        setEvents([])
      }
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '工单加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  function applySelected(order: RepairWorkOrder) {
    setLocationBuildingId(order.buildingId ? String(order.buildingId) : '')
    setLocationText(order.locationText ?? '')
    setSurveySummary(order.surveySummary ?? '')
    setPlanBudget(String(order.planBudget ?? 600))
    setFundSource(order.fundSource ?? 'PROPERTY_INTERNAL')
  }

  useDidShow(() => {
    reload()
  })

  usePullDownRefresh(async () => {
    await reload()
    Taro.stopPullDownRefresh()
  })

  async function select(order: RepairWorkOrder) {
    setSelected(order)
    applySelected(order)
    try {
      setEvents(await listRepairEvents(order.workOrderId))
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '流水加载失败', icon: 'none' })
    }
  }

  async function doAction(action: string, body: unknown, message: string) {
    if (!selected) return
    setActing(true)
    try {
      const next = await repairAction(selected.workOrderId, action, body)
      Taro.showToast({ title: message, icon: 'success' })
      await reload(next.workOrderId)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '操作失败', icon: 'none' })
    } finally {
      setActing(false)
    }
  }

  if (!canRead) {
    return (
      <View className="min-h-screen bg-neutral-50" style={{ padding: '48rpx 32rpx' }}>
        <Text style={{ color: '#5A6677' }}>当前身份没有维修工单查看权限</Text>
      </View>
    )
  }

  return (
    <ScrollView scrollY className="min-h-screen" style={{ backgroundColor: '#F4F5F7' }}>
      <View style={{ padding: '32rpx 32rpx 180rpx' }}>
        <View className="flex items-center justify-between" style={{ marginBottom: '22rpx' }}>
          <View>
            <Text style={{ display: 'block', fontSize: '36rpx', fontWeight: 700, color: '#0B0B0F' }}>
              维修工单
            </Text>
            <Text style={{ display: 'block', fontSize: '24rpx', color: '#717182', marginTop: '6rpx' }}>
              我的责任范围内 {items.length} 单
            </Text>
          </View>
          <Button size="mini" onClick={() => reload()} loading={loading}>
            刷新
          </Button>
        </View>

        {selected && (
          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '28rpx', marginBottom: '24rpx' }}>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <View className="flex-1">
                <Text style={{ display: 'block', fontSize: '30rpx', fontWeight: 700, color: '#0B0B0F' }}>
                  {selected.title}
                </Text>
                <Text style={{ display: 'block', fontSize: '22rpx', color: '#9A9AA5', marginTop: '6rpx' }}>
                  {selected.orderNo} · {formatRepairPlace(selected)}
                </Text>
              </View>
              <StatusChip tone={STATUS_TONE[selected.status]}>{REPAIR_STATUS_LABEL[selected.status]}</StatusChip>
            </View>
            <View style={{ color: '#717182', fontSize: '24rpx', lineHeight: 1.6, marginTop: '16rpx' }}>
              <MiniappRichText html={selected.description} emptyText="未填写详细描述" />
            </View>

            {canField && (
              <View style={{ marginTop: '24rpx' }}>
                {selected.status === 'NEED_MANUAL_LOCATION' && (
                  <View>
                    <Input
                      value={locationBuildingId}
                      type="number"
                      placeholder="楼栋 ID"
                      onInput={(e) => setLocationBuildingId(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Input
                      value={locationText}
                      placeholder="现场位置"
                      onInput={(e) => setLocationText(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Button
                      loading={acting}
                      onClick={() =>
                        doAction(
                          'correct-location',
                          {
                            buildingId: Number(locationBuildingId),
                            locationText,
                            reason: '小程序现场补充位置'
                          },
                          '位置已补充'
                        )
                      }
                      style={{ marginTop: '20rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                    >
                      补充位置
                    </Button>
                  </View>
                )}

                {['SUBMITTED', 'PENDING_VERIFY'].includes(selected.status) && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('verify-location', { remark: '小程序现场核验通过' }, '已核验')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    现场核验通过
                  </Button>
                )}

                {selected.status === 'ASSIGNED' && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('start-survey', { remark: '开始现场初勘' }, '已开始初勘')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    开始初勘
                  </Button>
                )}

                {['VERIFIED', 'ASSIGNED', 'SURVEYING'].includes(selected.status) && (
                  <View>
                    <Textarea
                      value={surveySummary}
                      placeholder="初勘结论、维修建议、现场证据摘要"
                      onInput={(e) => setSurveySummary(e.detail.value)}
                      style={{ width: '100%', minHeight: '150rpx', fontSize: '26rpx', marginTop: '20rpx' }}
                    />
                    <Input
                      value={planBudget}
                      type="digit"
                      placeholder="预算金额"
                      onInput={(e) => setPlanBudget(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Input
                      value={fundSource}
                      placeholder="资金来源，如 PROPERTY_INTERNAL"
                      onInput={(e) => setFundSource(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Button
                      loading={acting}
                      onClick={() =>
                        doAction(
                          'submit-plan',
                          {
                            surveySummary,
                            riskLevel: 'LOW',
                            planBudget: Number(planBudget || 0),
                            fundSource,
                            remark: '小程序提交方案预算'
                          },
                          '方案已提交'
                        )
                      }
                      style={{ marginTop: '20rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                    >
                      提交方案预算
                    </Button>
                  </View>
                )}

                {selected.status === 'APPROVED' && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('start-work', { remark: '小程序确认开工' }, '已开工')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    确认开工
                  </Button>
                )}

                {['IN_PROGRESS', 'RECTIFICATION_REQUIRED'].includes(selected.status) && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('submit-acceptance', { remark: '小程序提交验收' }, '已提交验收')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    提交验收
                  </Button>
                )}
              </View>
            )}

            <View style={{ marginTop: '24rpx', paddingTop: '20rpx', borderTop: '1rpx solid #ECEEF2' }}>
              <Text style={{ display: 'block', color: '#717182', fontSize: '24rpx' }}>最近流水</Text>
              {events.slice(0, 3).map((event) => (
                <Text key={event.eventId} style={{ display: 'block', color: '#9A9AA5', fontSize: '22rpx', marginTop: '10rpx' }}>
                  {event.action} · {fmtDate(event.createTime)}
                </Text>
              ))}
            </View>
          </View>
        )}

        {loading ? (
          <Text style={{ display: 'block', textAlign: 'center', color: '#9A9AA5', padding: '48rpx 0' }}>
            加载中…
          </Text>
        ) : items.length === 0 ? (
          <View className="bg-white" style={{ padding: '52rpx 0', borderRadius: '28rpx', textAlign: 'center' }}>
            <Text style={{ color: '#9A9AA5' }}>当前责任范围暂无维修工单</Text>
          </View>
        ) : (
          <View className="flex flex-col" style={{ gap: '18rpx' }}>
            {items.map((order) => (
              <View
                key={order.workOrderId}
                onClick={() => select(order)}
                className="bg-white"
                style={{
                  padding: '24rpx',
                  borderRadius: '24rpx',
                  border: selected?.workOrderId === order.workOrderId ? '2rpx solid #1B4F9C' : '1rpx solid rgba(0,0,0,0.05)'
                }}
              >
                <View className="flex items-center justify-between" style={{ gap: '16rpx' }}>
                  <Text style={{ flex: 1, color: '#0B0B0F', fontSize: '28rpx', fontWeight: 700 }}>
                    {order.title}
                  </Text>
                  <StatusChip tone={STATUS_TONE[order.status]}>{REPAIR_STATUS_LABEL[order.status]}</StatusChip>
                </View>
                <Text style={{ display: 'block', color: '#717182', fontSize: '23rpx', marginTop: '10rpx' }}>
                  {formatRepairPlace(order)} · {fmtDate(order.updateTime)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  )
}
