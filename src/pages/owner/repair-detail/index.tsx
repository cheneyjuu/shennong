// 关联业务：展示单张报修工单进度、楼栋维修征询及关联工程的已锁定方案；项目验收在独立任务中办理。
import { View, Text, ScrollView, Button, Image } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import {
  evaluateRepair,
  formatRepairPlace,
  getMyRepair,
  getMyRepairDecisionQuotePreview,
  listMyRepairLocalDecisions,
  REPAIR_STATUS_LABEL,
  submitMyRepairLocalDecisionVote,
  type RepairOwnerLocalDecision,
  type RepairAttachmentPreviewTicket,
  type RepairWorkOrder
} from '@/lib/repair'
import { formatRepairDate, REPAIR_STATUS_COLOR } from '@/lib/repair-view'
import {
  getMyRepairProjectDisclosure,
  type OwnerRepairProjectDisclosure
} from '@/lib/repair-project-disclosure'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import OwnerRepairProgress from '@/components/common/OwnerRepairProgress'
import OwnerRepairProjectDisclosurePanel from '@/components/repair/OwnerRepairProjectDisclosure'

type RepairDecisionChoice = 'AGREE' | 'DISAGREE' | 'ABSTAIN'

const REPAIR_DECISION_OPTIONS: {
  key: RepairDecisionChoice
  label: string
  icon: MiniIconName
  color: string
}[] = [
  { key: 'AGREE', label: '同意', icon: 'thumb-up', color: '#2E9E5B' },
  { key: 'DISAGREE', label: '不同意', icon: 'thumb-down', color: '#D14343' },
  { key: 'ABSTAIN', label: '弃权', icon: 'minus-circle', color: '#5A6677' }
]

const REPAIR_DECISION_LABEL: Record<RepairDecisionChoice, string> = {
  AGREE: '同意',
  DISAGREE: '不同意',
  ABSTAIN: '弃权'
}

function money(value: number): string {
  return Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function OwnerRepairDetail() {
  const router = useRouter()
  const workOrderId = Number(router.params.id)
  const [order, setOrder] = useState<RepairWorkOrder | null>(null)
  const [decisions, setDecisions] = useState<RepairOwnerLocalDecision[]>([])
  const [projectDisclosure, setProjectDisclosure] = useState<OwnerRepairProjectDisclosure | null>(null)
  const [loading, setLoading] = useState(true)
  const [actingDecisionId, setActingDecisionId] = useState<number | null>(null)
  const [selectedDecisionOpid, setSelectedDecisionOpid] = useState<number | null>(null)
  const [draftChoice, setDraftChoice] = useState<RepairDecisionChoice | null>(null)
  const [previewTicket, setPreviewTicket] = useState<RepairAttachmentPreviewTicket | null>(null)
  const [acting, setActing] = useState(false)

  async function reload() {
    if (!Number.isFinite(workOrderId) || workOrderId <= 0) {
      Taro.showToast({ title: '工单参数无效', icon: 'none' })
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [repair, allDecisions, publishedProject] = await Promise.all([
        getMyRepair(workOrderId),
        listMyRepairLocalDecisions(),
        getMyRepairProjectDisclosure(workOrderId)
      ])
      setOrder(repair)
      setProjectDisclosure(publishedProject)
      const currentDecisions = allDecisions.filter((decision) => decision.workOrderId === workOrderId)
      setDecisions(currentDecisions)
      setSelectedDecisionOpid((current) => (
        currentDecisions.some((decision) => decision.opid === current)
          ? current
          : currentDecisions[0]?.opid ?? null
      ))
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '工单加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  const selectedDecision = decisions.find((decision) => decision.opid === selectedDecisionOpid) ?? null

  useEffect(() => {
    setDraftChoice(selectedDecision?.myChoice ?? null)
  }, [selectedDecisionOpid, selectedDecision?.myChoice])

  async function previewQuote(decision: RepairOwnerLocalDecision) {
    Taro.showLoading({ title: '正在生成预览' })
    try {
      const ticket = await getMyRepairDecisionQuotePreview(decision.decisionId, decision.opid)
      if (!ticket.pagePreviewUrls?.length && ticket.contentType.startsWith('image/')) {
        ticket.pagePreviewUrls = [ticket.previewUrl]
      }
      if (!ticket.pagePreviewUrls?.length) throw new Error('附件暂时无法生成图片预览')
      setPreviewTicket(ticket)
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '报价附件预览失败', icon: 'none' })
    } finally {
      Taro.hideLoading()
    }
  }

  async function vote(decision: RepairOwnerLocalDecision, choice: RepairDecisionChoice) {
    const label = choice === 'AGREE' ? '同意' : choice === 'DISAGREE' ? '不同意' : '弃权'
    const confirmation = await Taro.showModal({
      title: `确认选择“${label}”`,
      content: `本次选择对应 ${decision.roomName}，表决结束前仍可修改。`,
      confirmText: '确认提交'
    })
    if (!confirmation.confirm) return
    setActingDecisionId(decision.decisionId)
    try {
      await submitMyRepairLocalDecisionVote(decision.decisionId, { opid: decision.opid, choice })
      Taro.showToast({ title: '表决已提交', icon: 'success' })
      await reload()
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '表决提交失败', icon: 'none' })
    } finally {
      setActingDecisionId(null)
    }
  }

  async function evaluate() {
    if (!order) return
    try {
      const result = await Taro.showActionSheet({ itemList: ['5分 满意', '4分 基本满意', '3分 一般'] })
      const score = [5, 4, 3][result.tapIndex] ?? 5
      setActing(true)
      await evaluateRepair(order.workOrderId, {
        satisfactionScore: score,
        comment: score >= 4 ? '业主确认完成' : '业主认为仍需关注'
      })
      Taro.showToast({ title: '评价已提交', icon: 'success' })
      await reload()
    } catch (error) {
      if (error instanceof Error && error.message.includes('cancel')) return
      Taro.showToast({ title: error instanceof Error ? error.message : '评价失败', icon: 'none' })
    } finally {
      setActing(false)
    }
  }

  if (loading || !order) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
        <OwnerNavHeader title="维修详情" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: '#8A93A2' }}>{loading ? '加载中…' : '工单不存在或不可见'}</Text>
        </View>
      </View>
    )
  }

  const statusColor = REPAIR_STATUS_COLOR[order.status]
  const showDecisionPanel = order.status === 'LOCAL_DECISION_PENDING' && selectedDecision !== null

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="维修详情" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(64rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '30rpx', borderRadius: '24rpx' }}>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <Text className="flex-1" style={{ fontSize: '34rpx', fontWeight: 700, color: '#1A2230', lineHeight: 1.45 }}>
                {order.title}
              </Text>
              <Text style={{ fontSize: '24rpx', fontWeight: 600, color: statusColor, whiteSpace: 'nowrap' }}>
                {REPAIR_STATUS_LABEL[order.status]}
              </Text>
            </View>
            <View style={{ fontSize: '26rpx', color: '#5A6677', lineHeight: 1.7, marginTop: '20rpx' }}>
              <MiniappRichText html={order.description} emptyText="未填写详细描述" />
            </View>
            <View style={{ marginTop: '22rpx', paddingTop: '20rpx', borderTop: '1rpx solid #ECEEF2' }}>
              <Text style={{ display: 'block', fontSize: '23rpx', color: '#8A93A2' }}>{order.orderNo}</Text>
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '24rpx', color: '#5A6677' }}>
                {formatRepairPlace(order)} · 提交于 {formatRepairDate(order.createTime)}
              </Text>
            </View>
          </View>

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>处理进度</Text>
            <OwnerRepairProgress status={order.status} />
          </View>

          {projectDisclosure && (
            <OwnerRepairProjectDisclosurePanel disclosure={projectDisclosure} />
          )}

          {order.status === 'PROJECT_LINKED' && !projectDisclosure && (
            <View className="bg-white" style={{ padding: '26rpx 28rpx', borderRadius: '24rpx', marginTop: '22rpx', borderLeft: '6rpx solid #2E9E5B' }}>
              <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 600, color: '#1E593B' }}>维修工程方案编制中</Text>
              <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '24rpx', lineHeight: 1.65, color: '#5A6677' }}>
                本报修已纳入维修工程项目。物业完成方案并锁定有效版本后，可在此查看工程范围、资金分摊、施工要求、验收规则和附件。
              </Text>
            </View>
          )}

          {decisions.length > 0 && (
            <View style={{ marginTop: '22rpx' }}>
              <Text style={{ display: 'block', margin: '0 8rpx 14rpx', fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>
                推荐方案与表决
              </Text>
              <View className="flex flex-col" style={{ gap: '18rpx' }}>
                {decisions.map((decision) => {
                  const active = decision.opid === selectedDecisionOpid
                  return (
                    <View
                      key={`${decision.decisionId}-${decision.opid}`}
                      className="bg-white"
                      onClick={() => setSelectedDecisionOpid(decision.opid)}
                      style={{
                        padding: '28rpx',
                        borderRadius: '24rpx',
                        border: active ? '3rpx solid #1B4F9C' : '3rpx solid transparent'
                      }}
                    >
                      <Text style={{ display: 'block', fontSize: '24rpx', color: '#5A6677' }}>
                        {decision.scopeLabel || '本楼栋维修'} · {decision.roomName} · {decision.buildArea} ㎡
                      </Text>
                      <Text style={{ display: 'block', marginTop: '18rpx', fontSize: '25rpx', color: '#303947', lineHeight: 1.65 }}>
                        {decision.surveySummary || '物业未填写方案摘要'}
                      </Text>
                      <View className="flex items-center justify-between" style={{ marginTop: '20rpx', padding: '20rpx', borderRadius: '14rpx', backgroundColor: '#F7F9FC', gap: '18rpx' }}>
                        <View className="flex-1">
                          <Text style={{ display: 'block', fontSize: '26rpx', fontWeight: 600, color: '#1A2230' }}>{decision.supplierName}</Text>
                          <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '23rpx', color: '#687384', lineHeight: 1.5 }}>
                            {decision.quoteSummary || '报价方案见附件'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: '29rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>¥{money(decision.quoteAmount)}</Text>
                      </View>
                      {decision.quoteAttachmentId && (
                        <Button size="mini" onClick={() => previewQuote(decision)} style={{ margin: '18rpx 0 0', color: '#1B4F9C', borderColor: '#B9CAE4', borderRadius: '12rpx' }}>
                          查看报价附件
                        </Button>
                      )}
                      <View className="flex items-center justify-between" style={{ marginTop: '22rpx' }}>
                        <View className="flex items-center" style={{ gap: '10rpx' }}>
                          <MiniIcon
                            name={decision.myChoice ? 'check' : 'vote'}
                            size={26}
                            color={decision.myChoice ? '#2E9E5B' : '#8A93A2'}
                          />
                          <Text style={{ fontSize: '23rpx', color: decision.myChoice ? '#2E9E5B' : '#8A93A2' }}>
                            {decision.myChoice ? `已选择${REPAIR_DECISION_LABEL[decision.myChoice]}` : '待表决'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: '23rpx', fontWeight: 600, color: active ? '#1B4F9C' : '#5A6677' }}>
                          {active ? '当前表决房屋' : '选择此房屋'}
                        </Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            </View>
          )}

          {order.status === 'LOCAL_DECISION_PENDING' && decisions.length === 0 && (
            <View className="bg-white" style={{ padding: '26rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
              <View className="flex items-start" style={{ gap: '14rpx' }}>
                <MiniIcon name="info" size={28} color="#1B4F9C" />
                <View className="flex-1">
                  <Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 600, color: '#1A2230' }}>当前账号暂无线上表决事项</Text>
                  <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.65 }}>
                    若本次采用微信接龙，请按楼栋长通知参与；如应由您在 C 端表决，请联系物业核对房屋绑定和表决范围。
                  </Text>
                </View>
              </View>
            </View>
          )}

          {order.status === 'COMPLETED' && (
            <Button loading={acting} disabled={acting} onClick={evaluate} style={{ marginTop: '22rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}>
              确认完成并评价
            </Button>
          )}

          {order.status === 'EVALUATED' && (
            <View className="bg-white" style={{ padding: '26rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
              <Text style={{ fontSize: '25rpx', color: '#5A6677', marginRight: '12rpx' }}>我的评价</Text>
              {Array.from({ length: order.satisfactionScore ?? 0 }).map((_, index) => (
                <Text key={index} style={{ fontSize: '28rpx', color: '#E08A1E' }}>★</Text>
              ))}
              {order.satisfactionComment && (
                <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '24rpx', color: '#5A6677' }}>{order.satisfactionComment}</Text>
              )}
            </View>
          )}

          {showDecisionPanel && <View style={{ height: '420rpx' }} />}
        </View>
      </ScrollView>

      {showDecisionPanel && selectedDecision && (
        <View
          className="bg-white"
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 20,
            borderTop: '1rpx solid #ECEEF2',
            boxShadow: '0 -16rpx 48rpx -32rpx rgba(0,0,0,0.2)'
          }}
        >
          <View style={{ padding: '28rpx 32rpx calc(36rpx + env(safe-area-inset-bottom))' }}>
            <View
              className="flex items-center"
              style={{
                gap: '12rpx',
                marginBottom: '20rpx',
                padding: '16rpx 24rpx',
                borderRadius: '16rpx',
                backgroundColor: '#EAF1FB'
              }}
            >
              <MiniIcon name="home" size={28} color="#1B4F9C" />
              <Text style={{ flex: 1, fontSize: '25rpx', color: '#1B4F9C' }}>
                以 {selectedDecision.roomName}（{selectedDecision.buildArea}㎡）参与表决
              </Text>
            </View>

            <View className="flex" style={{ gap: '20rpx' }}>
              {REPAIR_DECISION_OPTIONS.map((option) => {
                const selected = draftChoice === option.key
                return (
                  <View
                    key={option.key}
                    className="flex-1 flex flex-col items-center"
                    onClick={() => {
                      if (actingDecisionId === null) setDraftChoice(option.key)
                    }}
                    style={{
                      gap: '8rpx',
                      height: '116rpx',
                      borderRadius: '20rpx',
                      justifyContent: 'center',
                      backgroundColor: selected ? option.color : `${option.color}14`,
                      border: selected ? `3rpx solid ${option.color}` : '3rpx solid transparent',
                      opacity: actingDecisionId === selectedDecision.decisionId ? 0.6 : 1
                    }}
                  >
                    <MiniIcon name={option.icon} size={42} color={selected ? '#FFFFFF' : option.color} stroke={3} />
                    <Text style={{ fontSize: '26rpx', fontWeight: 600, color: selected ? '#FFFFFF' : option.color }}>
                      {option.label}
                    </Text>
                  </View>
                )
              })}
            </View>

            <Button
              disabled={!draftChoice || actingDecisionId === selectedDecision.decisionId}
              loading={actingDecisionId === selectedDecision.decisionId}
              onClick={() => {
                if (draftChoice) vote(selectedDecision, draftChoice)
              }}
              style={{
                marginTop: '20rpx',
                height: '88rpx',
                borderRadius: '14rpx',
                backgroundColor: draftChoice ? '#1B4F9C' : '#C5CFDD',
                color: '#FFFFFF',
                fontSize: '29rpx',
                fontWeight: 600,
                lineHeight: '88rpx'
              }}
            >
              {selectedDecision.myChoice ? '确认修改表决' : '确认表决'}
            </Button>
          </View>
        </View>
      )}

      {previewTicket && (
        <View
          className="fixed inset-0 flex items-center justify-center"
          onClick={() => setPreviewTicket(null)}
          style={{ zIndex: 40, padding: '48rpx 28rpx', backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
        >
          <View
            className="bg-white flex flex-col"
            onClick={(event) => event.stopPropagation()}
            style={{ width: '100%', height: '88vh', borderRadius: '20rpx', overflow: 'hidden' }}
          >
            <View className="flex items-center" style={{ flexShrink: 0, padding: '24rpx 28rpx', borderBottom: '1rpx solid #ECEEF2', gap: '18rpx' }}>
              <View className="flex-1">
                <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>报价附件预览</Text>
                <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '21rpx', color: '#8A93A2' }}>
                  {previewTicket.originalFileName} · {previewTicket.pagePreviewUrls?.length ?? 0} 页
                </Text>
              </View>
              <View onClick={() => setPreviewTicket(null)} style={{ padding: '10rpx' }}>
                <MiniIcon name="close" size={34} color="#5A6677" />
              </View>
            </View>
            <ScrollView scrollY className="flex-1" style={{ minHeight: 0, backgroundColor: '#E9EDF3' }}>
              <View style={{ padding: '20rpx' }}>
                {previewTicket.pagePreviewUrls?.map((url, index) => (
                  <View key={url} style={{ marginBottom: '20rpx', backgroundColor: '#FFFFFF' }}>
                    <Image src={url} mode="widthFix" style={{ display: 'block', width: '100%' }} />
                    <Text style={{ display: 'block', padding: '12rpx', textAlign: 'center', fontSize: '21rpx', color: '#8A93A2' }}>
                      第 {index + 1} 页
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  )
}
