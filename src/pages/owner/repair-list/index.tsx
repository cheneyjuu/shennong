// 关联业务：业主查看本人及名下房屋公共维修工单，并从列表直接进入进度、表决与验收流程。
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import {
  formatRepairPlace,
  isRepairClosed,
  listMyRepairLocalDecisions,
  listMyRepairProjectDecisionTasks,
  listMyRepairProjectAcceptanceTasks,
  listMyRepairs,
  REPAIR_STATUS_LABEL,
  type RepairOwnerLocalDecision,
  type RepairProjectDecisionTask,
  type RepairProjectAcceptanceTask,
  type RepairWorkOrder
} from '@/lib/repair'
import { formatRepairDate, REPAIR_STATUS_COLOR } from '@/lib/repair-view'
import useStore from '@/lib/store'
import MiniIcon from '@/components/common/MiniIcon'
import OwnerRepairProgress from '@/components/common/OwnerRepairProgress'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'
import OwnerTabPageHeader from '@/components/common/OwnerTabPageHeader'
import OwnerSegmentedControl from '@/components/common/OwnerSegmentedControl'

type RepairFilter = 'ALL' | 'ACTIVE' | 'CLOSED'

const FILTERS: { key: RepairFilter; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'ACTIVE', label: '处理中' },
  { key: 'CLOSED', label: '已结束' }
]

function isOwnerRepairActive(order: RepairWorkOrder): boolean {
  return !isRepairClosed(order.status) && order.status !== 'EVALUATED'
}

export default function OwnerRepairList() {
  const isOwner = useStore((state) => state.user?.identity_type === 'C_USER')
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [localDecisions, setLocalDecisions] = useState<RepairOwnerLocalDecision[]>([])
  const [projectDecisionTasks, setProjectDecisionTasks] = useState<RepairProjectDecisionTask[]>([])
  const [acceptanceTasks, setAcceptanceTasks] = useState<RepairProjectAcceptanceTask[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<RepairFilter>('ALL')

  async function reload() {
    setLoading(true)
    try {
      const [repairs, decisions, projectDecisions, projectAcceptances] = await Promise.all([
        listMyRepairs(),
        listMyRepairLocalDecisions(),
        isOwner ? listMyRepairProjectDecisionTasks() : Promise.resolve([]),
        isOwner ? listMyRepairProjectAcceptanceTasks() : Promise.resolve([])
      ])
      setItems(repairs)
      setLocalDecisions(decisions)
      setProjectDecisionTasks(projectDecisions)
      setAcceptanceTasks(projectAcceptances)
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

  const activeCount = items.filter(isOwnerRepairActive).length
  const pendingWorkOrderIds = new Set(localDecisions.map((decision) => decision.workOrderId))
  const visibleProjectDecisionTasks = filter === 'CLOSED' ? [] : projectDecisionTasks
  const visibleAcceptanceTasks = filter === 'CLOSED' ? [] : acceptanceTasks
  const filteredItems = items.filter((item) => {
    if (filter === 'ACTIVE') return isOwnerRepairActive(item)
    if (filter === 'CLOSED') return !isOwnerRepairActive(item)
    return true
  })
  const filterOptions = FILTERS.map((item) => ({
    ...item,
    count: item.key === 'ALL'
      ? items.length
      : item.key === 'ACTIVE'
        ? activeCount
        : items.length - activeCount
  }))

  return (
    <View className="min-h-screen flex flex-col motion-screen-enter" style={{ backgroundColor: '#F4F6FA' }}>
      <View style={{ position: 'sticky', top: 0, zIndex: 10 }}>
        <OwnerTabPageHeader title="维修服务" description="提交报修，并查看方案表决、施工与验收进度">
          <OwnerSegmentedControl value={filter} options={filterOptions} onChange={setFilter} />
        </OwnerTabPageHeader>
      </View>

      <View className="flex-1" style={{ minHeight: 0 }}>
        <View
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '10rpx 32rpx calc(220rpx + env(safe-area-inset-bottom))'
          }}
        >
          {loading ? (
            <CardListSkeleton count={3} cardHeight="210rpx" />
          ) : (
            <>
              {visibleProjectDecisionTasks.length > 0 && (
                <View style={{ marginBottom: '26rpx' }}>
                  <View className="flex items-center justify-between" style={{ margin: '0 2rpx 13rpx' }}>
                    <View className="flex items-center" style={{ gap: '9rpx' }}>
                      <MiniIcon name="vote" size={26} color="#1B4F9C" />
                      <Text style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238' }}>待我表决</Text>
                    </View>
                    <Text style={{ color: '#8A430A', fontSize: '21rpx', fontWeight: 600 }}>{visibleProjectDecisionTasks.length} 项</Text>
                  </View>
                  <View className="flex flex-col" style={{ gap: '14rpx' }}>
                    {visibleProjectDecisionTasks.map((task) => (
                      <View
                        key={task.decisionId}
                        className="motion-card bg-white"
                        hoverClass="repair-card-hover"
                        onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-decision/index?decisionId=${task.decisionId}` })}
                        style={{ padding: '22rpx 24rpx', border: '1rpx solid #D9E3F1', borderLeft: '6rpx solid #1B4F9C', borderRadius: '16rpx' }}
                      >
                        <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                          <Text className="flex-1" style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238', lineHeight: 1.45 }}>{task.projectName}</Text>
                          <View className="flex items-center" style={{ gap: '8rpx', flexShrink: 0 }}>
                            <Text style={{ fontSize: '21rpx', fontWeight: 700, color: task.myChoice ? '#197A5A' : '#8A430A' }}>{task.myChoice ? '已表决' : '待处理'}</Text>
                            <MiniIcon name="chevron-right" size={24} color="#748094" />
                          </View>
                        </View>
                        <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '22rpx', color: '#5A6677', lineHeight: 1.6 }}>{task.scopeLabel}</Text>
                        <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '21rpx', color: '#7A8595' }}>{task.roomName || `房屋 ${task.roomId}`} · {Number(task.buildArea).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} ㎡</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {visibleAcceptanceTasks.length > 0 && (
                <View style={{ marginBottom: '26rpx' }}>
                  <View className="flex items-center justify-between" style={{ margin: '0 2rpx 13rpx' }}>
                    <View className="flex items-center" style={{ gap: '9rpx' }}>
                      <MiniIcon name="task" size={26} color="#1B4F9C" />
                      <Text style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238' }}>待我验收</Text>
                    </View>
                    <Text style={{ color: '#8A430A', fontSize: '21rpx', fontWeight: 600 }}>{visibleAcceptanceTasks.length} 项</Text>
                  </View>
                  <View className="flex flex-col" style={{ gap: '14rpx' }}>
                    {visibleAcceptanceTasks.map((task) => (
                      <View
                        key={task.projectId}
                        className="motion-card bg-white"
                        hoverClass="repair-card-hover"
                        onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-acceptance/index?projectId=${task.projectId}` })}
                        style={{ padding: '22rpx 24rpx', border: '1rpx solid #D9E3F1', borderLeft: '6rpx solid #1B4F9C', borderRadius: '16rpx' }}
                      >
                        <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                          <Text className="flex-1" style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238', lineHeight: 1.45 }}>{task.projectName}</Text>
                          <View className="flex items-center" style={{ gap: '8rpx', flexShrink: 0 }}>
                            <Text style={{ fontSize: '21rpx', fontWeight: 700, color: task.currentSubmission ? '#197A5A' : '#8A430A' }}>{task.currentSubmission ? '已提交' : '待处理'}</Text>
                            <MiniIcon name="chevron-right" size={24} color="#748094" />
                          </View>
                        </View>
                        <Text style={{ display: 'block', marginTop: '13rpx', fontSize: '22rpx', color: '#5A6677' }}>
                          第 {task.round.roundNo} 轮 · 已有 {task.summary.participatingAffectedOwnerCount} 名受影响业主参与，最低 {task.policy.minimumAffectedOwnerParticipants} 名
                        </Text>
                        <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '21rpx', color: '#7A8595' }}>
                          {task.policy.affectedOwnerPassRule === 'ALL'
                            ? '参与验收的受影响业主须全部通过'
                            : `同意比例须达到 ${(Number(task.policy.affectedOwnerApprovalRatio) * 100).toFixed(0)}%`}
                          {' · '}{task.summary.buildingLeaderPassed ? '楼组长已通过' : '等待楼组长验收'}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {filteredItems.length === 0 && visibleProjectDecisionTasks.length === 0 && visibleAcceptanceTasks.length === 0 ? (
                <View className="bg-white flex flex-col items-center" style={{ marginTop: visibleAcceptanceTasks.length > 0 ? '12rpx' : '80rpx', padding: '60rpx 32rpx', borderRadius: '16rpx', textAlign: 'center' }}>
                  <View className="flex items-center justify-center" style={{ width: '88rpx', height: '88rpx', borderRadius: '24rpx', backgroundColor: '#FFF0DF' }}>
                    <MiniIcon name="wrench" size={42} color="#B75C12" />
                  </View>
                  <Text style={{ display: 'block', marginTop: '20rpx', color: '#5A6677', fontSize: '27rpx' }}>
                    {filter === 'ALL' ? '暂无报修记录' : filter === 'ACTIVE' ? '暂无处理中的报修' : '暂无已结束的报修'}
                  </Text>
                </View>
              ) : (
                <View className="flex flex-col" style={{ gap: '16rpx' }}>
                  {filteredItems.map((order) => {
                    const hasOnlineDecision = pendingWorkOrderIds.has(order.workOrderId)
                    const statusColor = REPAIR_STATUS_COLOR[order.status]
                    return (
                      <View
                        key={order.workOrderId}
                        className="motion-card bg-white"
                        hoverClass="repair-card-hover"
                        onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-detail/index?id=${order.workOrderId}` })}
                        style={{
                          padding: '22rpx 24rpx',
                          borderRadius: '16rpx',
                          border: '1rpx solid #E1E7EF'
                        }}
                      >
                        <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                          <Text
                            className="flex-1"
                            style={{ display: 'block', fontSize: '28rpx', fontWeight: 700, color: '#172238', lineHeight: 1.45 }}
                          >
                            {order.title}
                          </Text>
                          <View className="flex items-center" style={{ gap: '7rpx', flexShrink: 0 }}>
                            <Text style={{ fontSize: '21rpx', fontWeight: 700, color: statusColor }}>
                              {hasOnlineDecision ? '待我表决' : REPAIR_STATUS_LABEL[order.status]}
                            </Text>
                            <MiniIcon name="chevron-right" size={24} color="#748094" />
                          </View>
                        </View>

                        <View className="flex items-center" style={{ marginTop: '13rpx', gap: '7rpx' }}>
                          <MiniIcon name="building" size={20} color="#748094" />
                          <Text
                            className="flex-1"
                            style={{ minWidth: 0, color: '#647184', fontSize: '22rpx', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {formatRepairPlace(order)}
                          </Text>
                        </View>
                        <Text style={{ display: 'block', color: '#8A93A2', fontSize: '20rpx', marginTop: '7rpx' }}>
                          {order.orderNo} · 提交于 {formatRepairDate(order.createTime)}
                        </Text>

                        <OwnerRepairProgress status={order.status} compact />
                      </View>
                    )
                  })}
                </View>
              )}
            </>
          )}
        </View>
      </View>

      <View
        onClick={() => Taro.navigateTo({ url: '/pages/owner/repair-submit/index' })}
        className="motion-press"
        style={{
          position: 'fixed',
          right: '32rpx',
          bottom: 'calc(160rpx + env(safe-area-inset-bottom))',
          height: '84rpx',
          padding: '0 28rpx',
          borderRadius: '16rpx',
          backgroundColor: '#1B4F9C',
          boxShadow: '0 14rpx 34rpx -12rpx rgba(27,79,156,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12rpx',
          zIndex: 20
        }}
      >
        <MiniIcon name="plus" size={30} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontSize: '28rpx', fontWeight: 700 }}>发起报修</Text>
      </View>
    </View>
  )
}
