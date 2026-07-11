import { View, Text, ScrollView, Button, Input, Textarea } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import {
  evaluateRepair,
  formatRepairPlace,
  isRepairClosed,
  listMyAcceptanceRooms,
  listMyRepairs,
  recordMyRepairAcceptance,
  REPAIR_STATUS_LABEL,
  type RepairStatus,
  type RepairWorkOrder
} from '@/lib/repair'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

const STEPS = ['接报', '处理中', '已完成', '已评价']

const STATUS_COLOR: Record<RepairStatus, string> = {
  SUBMITTED: '#5A6677',
  PENDING_VERIFY: '#E08A1E',
  NEED_MANUAL_LOCATION: '#E08A1E',
  VERIFIED: '#1B4F9C',
  ASSIGNED: '#1B4F9C',
  SURVEYING: '#E08A1E',
  SURVEY_COMPLETED: '#1B4F9C',
  QUOTE_COLLECTING: '#E08A1E',
  QUOTE_SUBMITTED: '#1B4F9C',
  SUPPLIER_RECOMMENDED: '#1B4F9C',
  PLAN_SUBMITTED: '#E08A1E',
  LOCAL_DECISION_PENDING: '#E08A1E',
  LOCAL_DECISION_PASSED: '#1B4F9C',
  ASSEMBLY_DECISION_PENDING: '#E08A1E',
  APPROVAL_DOCUMENT_PREPARING: '#E08A1E',
  PRICE_REVIEW_PENDING: '#E08A1E',
  GOVERNANCE_PENDING: '#E08A1E',
  GOVERNANCE_CONFIRMED: '#1B4F9C',
  SEALED: '#2E9E5B',
  CONTRACT_SIGNING: '#E08A1E',
  CONTRACT_EFFECTIVE: '#2E9E5B',
  APPROVED: '#2E9E5B',
  IN_PROGRESS: '#E08A1E',
  PENDING_ACCEPTANCE: '#1B4F9C',
  ACCEPTANCE_EXCEPTION: '#E08A1E',
  RECTIFICATION_REQUIRED: '#D14343',
  COMPLETED: '#1B4F9C',
  EVALUATED: '#2E9E5B',
  ARCHIVED: '#5A6677',
  REJECTED: '#D14343',
  CANCELLED: '#5A6677',
  SUSPENDED: '#E08A1E',
  ESCALATED: '#D14343',
  REASSIGN_REQUIRED: '#E08A1E',
  PLAN_REVISION_REQUIRED: '#E08A1E',
  CHANGE_REVIEW_PENDING: '#E08A1E',
  PAYMENT_EXCEPTION: '#D14343',
  HANDOVER_LOCK: '#D14343',
  EMERGENCY_REPORTED: '#D14343',
  EMERGENCY_MITIGATION: '#D14343',
  EMERGENCY_PLAN_PENDING: '#E08A1E',
  EMERGENCY_REPAIRING: '#D14343'
}

function fmtDate(value?: string | null): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(5, 16)
}

function repairStep(status: RepairStatus): number {
  if (status === 'EVALUATED' || status === 'ARCHIVED') return 4
  if (status === 'COMPLETED') return 3
  if (status === 'PENDING_ACCEPTANCE' || status === 'ACCEPTANCE_EXCEPTION') return 3
  if ([
    'ASSIGNED',
    'SURVEYING',
    'SURVEY_COMPLETED',
    'PLAN_SUBMITTED',
    'QUOTE_COLLECTING',
    'QUOTE_SUBMITTED',
    'SUPPLIER_RECOMMENDED',
    'LOCAL_DECISION_PENDING',
    'LOCAL_DECISION_PASSED',
    'ASSEMBLY_DECISION_PENDING',
    'APPROVAL_DOCUMENT_PREPARING',
    'PRICE_REVIEW_PENDING',
    'GOVERNANCE_PENDING',
    'GOVERNANCE_CONFIRMED',
    'SEALED',
    'CONTRACT_SIGNING',
    'CONTRACT_EFFECTIVE',
    'APPROVED',
    'IN_PROGRESS',
    'RECTIFICATION_REQUIRED',
    'SUSPENDED',
    'ESCALATED',
    'REASSIGN_REQUIRED',
    'PLAN_REVISION_REQUIRED',
    'CHANGE_REVIEW_PENDING',
    'PAYMENT_EXCEPTION',
    'HANDOVER_LOCK',
    'EMERGENCY_REPORTED',
    'EMERGENCY_MITIGATION',
    'EMERGENCY_PLAN_PENDING',
    'EMERGENCY_REPAIRING'
  ].includes(status)) return 2
  if (['SUBMITTED', 'PENDING_VERIFY', 'NEED_MANUAL_LOCATION', 'VERIFIED'].includes(status)) return 1
  return 1
}

export default function OwnerRepairList() {
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<number | null>(null)
  const [acceptanceRooms, setAcceptanceRooms] = useState<Record<number, number[]>>({})
  const [acceptanceName, setAcceptanceName] = useState('')
  const [acceptanceOpinion, setAcceptanceOpinion] = useState('')

  async function reload() {
    setLoading(true)
    try {
      const repairs = await listMyRepairs()
      setItems(repairs)
      const pending = repairs.filter((item) => ['PENDING_ACCEPTANCE', 'ACCEPTANCE_EXCEPTION', 'RECTIFICATION_REQUIRED'].includes(item.status))
      const rooms = await Promise.all(pending.map(async (item) => [item.workOrderId, await listMyAcceptanceRooms(item.workOrderId)] as const))
      setAcceptanceRooms(Object.fromEntries(rooms))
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

  async function submitAcceptance(order: RepairWorkOrder, roomId: number, conclusion: 'PASSED' | 'RECTIFICATION_REQUIRED') {
    if (!acceptanceName.trim()) {
      Taro.showToast({ title: '请填写验收人姓名', icon: 'none' })
      return
    }
    if (conclusion === 'RECTIFICATION_REQUIRED' && !acceptanceOpinion.trim()) {
      Taro.showToast({ title: '请填写整改事项', icon: 'none' })
      return
    }
    setActingId(order.workOrderId)
    try {
      await recordMyRepairAcceptance(order.workOrderId, {
        roomId,
        participantName: acceptanceName.trim(),
        conclusion,
        opinion: acceptanceOpinion.trim() || undefined,
        remark: conclusion === 'PASSED' ? '受影响业主验收通过' : '受影响业主要求整改'
      })
      Taro.showToast({ title: conclusion === 'PASSED' ? '验收已确认' : '整改要求已提交', icon: 'success' })
      await reload()
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '验收提交失败', icon: 'none' })
    } finally {
      setActingId(null)
    }
  }

  const activeCount = items.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length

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
            已提交 {items.length} 单，处理中 {activeCount} 单
          </Text>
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
                      <Text style={{ display: 'block', fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
                        {order.title}
                      </Text>
                    </View>
                    <Text style={{ fontSize: '24rpx', fontWeight: 600, color: STATUS_COLOR[order.status] }}>
                      {REPAIR_STATUS_LABEL[order.status]}
                    </Text>
                  </View>
                  <View style={{ fontSize: '25rpx', color: '#5A6677', lineHeight: 1.6, marginTop: '18rpx' }}>
                    <MiniappRichText html={order.description} emptyText="未填写详细描述" />
                  </View>
                  <Text style={{ display: 'block', color: '#8A93A2', fontSize: '23rpx', marginTop: '16rpx' }}>
                    {formatRepairPlace(order)} · {order.orderNo} · {fmtDate(order.createTime)}
                  </Text>
                  <View className="flex items-center" style={{ marginTop: '28rpx' }}>
                    {STEPS.map((step, i) => {
                      const reached = i < repairStep(order.status)
                      const color = STATUS_COLOR[order.status]
                      return (
                        <View
                          key={step}
                          className="flex items-center"
                          style={{ flex: i < STEPS.length - 1 ? 1 : 'none' }}
                        >
                          <View className="flex flex-col items-center" style={{ width: 0 }}>
                            <View
                              className="flex items-center justify-center"
                              style={{
                                width: '36rpx',
                                height: '36rpx',
                                borderRadius: '999rpx',
                                backgroundColor: reached ? color : '#ECEEF2'
                              }}
                            >
                              {reached && <MiniIcon name="check" size={22} color="#FFFFFF" stroke={3} />}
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
                          {i < STEPS.length - 1 && (
                            <View
                              style={{
                                flex: 1,
                                height: '4rpx',
                                margin: '0 4rpx 32rpx',
                                backgroundColor: i < repairStep(order.status) - 1 ? color : '#ECEEF2'
                              }}
                            />
                          )}
                        </View>
                      )
                    })}
                  </View>
                  {['PENDING_ACCEPTANCE', 'ACCEPTANCE_EXCEPTION', 'RECTIFICATION_REQUIRED'].includes(order.status) &&
                    (acceptanceRooms[order.workOrderId]?.length ?? 0) > 0 && (
                    <View style={{ marginTop: '28rpx', paddingTop: '22rpx', borderTop: '1rpx solid #ECEEF2' }}>
                      <Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 600, color: '#1A2230' }}>
                        受影响业主验收
                      </Text>
                      <Input
                        value={acceptanceName}
                        placeholder="验收人姓名"
                        onInput={(event) => setAcceptanceName(event.detail.value)}
                        style={{ marginTop: '16rpx', padding: '16rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                      />
                      <Textarea
                        value={acceptanceOpinion}
                        placeholder="验收意见；要求整改时必填"
                        onInput={(event) => setAcceptanceOpinion(event.detail.value)}
                        style={{ width: '100%', minHeight: '120rpx', marginTop: '14rpx', padding: '16rpx', backgroundColor: '#F7F8FA', borderRadius: '14rpx' }}
                      />
                      {acceptanceRooms[order.workOrderId].map((roomId) => (
                        <View key={roomId} style={{ marginTop: '18rpx' }}>
                          <Text style={{ display: 'block', fontSize: '23rpx', color: '#5A6677', marginBottom: '12rpx' }}>
                            房屋 {roomId}
                          </Text>
                          <View className="flex" style={{ gap: '14rpx' }}>
                            <Button
                              size="mini"
                              loading={actingId === order.workOrderId}
                              onClick={() => submitAcceptance(order, roomId, 'PASSED')}
                              style={{ flex: 1, backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '14rpx' }}
                            >
                              验收通过
                            </Button>
                            <Button
                              size="mini"
                              loading={actingId === order.workOrderId}
                              onClick={() => submitAcceptance(order, roomId, 'RECTIFICATION_REQUIRED')}
                              style={{ flex: 1, color: '#D14343', borderRadius: '14rpx' }}
                            >
                              要求整改
                            </Button>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                  {order.status === 'EVALUATED' && (
                    <View
                      className="flex items-center"
                      style={{ gap: '4rpx', marginTop: '24rpx', paddingTop: '20rpx', borderTop: '1rpx solid #ECEEF2' }}
                    >
                      <Text style={{ fontSize: '24rpx', color: '#5A6677', marginRight: '8rpx' }}>我的评价</Text>
                      {[1, 2, 3, 4, 5].map((score) => (
                        <Text key={score} style={{ fontSize: '26rpx', color: '#E08A1E' }}>★</Text>
                      ))}
                    </View>
                  )}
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
                  {order.fundGateBlocked && (
                    <Text style={{ display: 'block', color: '#A85F1F', fontSize: '23rpx', marginTop: '18rpx' }}>
                      资金闸门关闭
                    </Text>
                  )}
                </View>
              ))}
            </View>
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
        <MiniIcon name="plus" size={34} color="#FFFFFF" stroke={3} />
        <Text style={{ color: '#FFFFFF', fontSize: '30rpx', fontWeight: 600 }}>发起报修</Text>
      </View>
    </View>
  )
}
