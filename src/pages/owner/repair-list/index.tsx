// 关联业务：业主查看本人及名下房屋公共维修工单，并从列表直接进入进度、表决与验收流程。
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, usePageScroll, usePullDownRefresh } from '@tarojs/taro'
import { useRef, useState } from 'react'
import {
  formatRepairPlace,
  isRepairClosed,
  listMyRepairLocalDecisions,
  listMyRepairProjectVotingTasks,
  listMyRepairProjectAcceptanceTasks,
  listMyRepairs,
  REPAIR_STATUS_LABEL,
  type RepairOwnerLocalDecision,
  type RepairProjectVotingTask,
  type RepairProjectAcceptanceTask,
  type RepairWorkOrder
} from '@/lib/repair'
import { formatRepairDate, REPAIR_STATUS_COLOR } from '@/lib/repair-view'
import {
  groupRepairVotingTasks,
  repairVotingPropertyLabel,
  repairVotingStage,
  type OwnerVotingStage
} from '@/lib/owner-voting-center'
import useStore from '@/lib/store'
import MiniIcon from '@/components/common/MiniIcon'
import OwnerRepairProgress from '@/components/common/OwnerRepairProgress'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'
import OwnerEmptyState from '@/components/common/OwnerEmptyState'
import OwnerTabPageHeader from '@/components/common/OwnerTabPageHeader'
import OwnerSegmentedControl from '@/components/common/OwnerSegmentedControl'
import OwnerStickyFilter from '@/components/common/OwnerStickyFilter'
import OwnerInlineNotice from '@/components/common/OwnerInlineNotice'
import { getServiceHeaderBackdropScrollThreshold } from '@/components/common/MockStatusBar'
import { OWNER_TAB_INDEX, useOwnerTabSelection } from '@/lib/owner-tab'

type RepairFilter = 'ALL' | 'ACTIVE' | 'CLOSED'

const FILTERS: { key: RepairFilter; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'ACTIVE', label: '处理中' },
  { key: 'CLOSED', label: '已结束' }
]

const VOTING_MODE_LABEL: Record<RepairProjectVotingTask['collectionMode'], string> = {
  PAPER: '纸质书面表决',
  ONLINE_WITH_PAPER_ASSISTANCE: '线上实名表决，可申请纸质协助',
  PAPER_AND_ONLINE: '纸质与线上并行表决'
}

function votingTaskStatus(task: RepairProjectVotingTask): { label: string; color: string } {
  if (task.status === 'SETTLED') {
    return task.result === 'PASSED'
      ? { label: '表决通过', color: '#197A5A' }
      : { label: '未通过', color: '#A33A3A' }
  }
  if (task.status === 'VOIDED') return { label: '已终止', color: '#667184' }
  if (task.status === 'PREPARED') return { label: '待公示', color: '#667184' }
  return { label: '投票中', color: '#8A430A' }
}

function votingShortcutActionLabel(stage: OwnerVotingStage): string {
  if (stage === 'VOTING') return '前往投票'
  if (stage === 'PUBLISHED') return '查看方案'
  return '查看结果'
}

function isOwnerRepairActive(order: RepairWorkOrder): boolean {
  return !isRepairClosed(order.status) && order.status !== 'EVALUATED'
}

export default function OwnerRepairList() {
  useOwnerTabSelection(OWNER_TAB_INDEX.repair)
  const isOwner = useStore((state) => state.user?.identity_type === 'C_USER')
  const tenantName = useStore((state) => state.user?.tenant_name?.trim() || null)
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [localDecisions, setLocalDecisions] = useState<RepairOwnerLocalDecision[]>([])
  const [projectVotingTasks, setProjectVotingTasks] = useState<RepairProjectVotingTask[]>([])
  const [acceptanceTasks, setAcceptanceTasks] = useState<RepairProjectAcceptanceTask[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dataNotice, setDataNotice] = useState<string | null>(null)
  const [filter, setFilter] = useState<RepairFilter>('ALL')
  const [filterStuck, setFilterStuck] = useState(false)
  const hasLoadedRef = useRef(false)
  const filterBackdropThreshold = useRef(getServiceHeaderBackdropScrollThreshold()).current

  async function reload() {
    const firstLoad = !hasLoadedRef.current
    if (firstLoad) setLoading(true)
    else setRefreshing(true)
    try {
      const [repairs, decisions, projectVotes, projectAcceptances] = await Promise.allSettled([
        listMyRepairs(),
        listMyRepairLocalDecisions(),
        isOwner ? listMyRepairProjectVotingTasks() : Promise.resolve([]),
        isOwner ? listMyRepairProjectAcceptanceTasks() : Promise.resolve([])
      ])
      if (repairs.status === 'fulfilled') setItems(repairs.value)
      if (decisions.status === 'fulfilled') setLocalDecisions(decisions.value)
      if (projectVotes.status === 'fulfilled') setProjectVotingTasks(projectVotes.value)
      if (projectAcceptances.status === 'fulfilled') setAcceptanceTasks(projectAcceptances.value)

      const repairsFailed = repairs.status === 'rejected'
      const auxiliaryFailed = decisions.status === 'rejected'
        || projectVotes.status === 'rejected'
        || projectAcceptances.status === 'rejected'
      const repairsMessage = repairsFailed && repairs.reason instanceof Error
        ? repairs.reason.message
        : repairsFailed ? '报修加载失败' : null
      setLoadError(repairsMessage)
      setDataNotice(repairsFailed
        ? '报修记录暂未更新；待表决和待验收任务会按各自接口的成功结果继续展示。'
        : auxiliaryFailed
          ? '部分表决或验收任务暂不可用，报修记录仍可正常查看。'
          : null)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
      setRefreshing(false)
    }
  }

  useDidShow(() => {
    void reload()
  })

  usePullDownRefresh(async () => {
    try {
      await reload()
    } finally {
      Taro.stopPullDownRefresh()
    }
  })

  usePageScroll(({ scrollTop }) => {
    const next = scrollTop >= filterBackdropThreshold
    setFilterStuck((current) => current === next ? current : next)
  })

  const activeCount = items.filter(isOwnerRepairActive).length
  const pendingWorkOrderIds = new Set(localDecisions.map((decision) => decision.workOrderId))
  const projectVotingTaskGroups = groupRepairVotingTasks(projectVotingTasks)
  const visibleProjectVotingTasks = filter === 'CLOSED'
    ? projectVotingTaskGroups.filter(({ task }) => task.status === 'SETTLED' || task.status === 'VOIDED')
    : filter === 'ACTIVE'
      ? projectVotingTaskGroups.filter(({ task }) => task.status === 'PREPARED' || task.status === 'VOTING')
      : projectVotingTaskGroups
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
  const hasAnyRepairData = items.length > 0 || localDecisions.length > 0 || projectVotingTasks.length > 0 || acceptanceTasks.length > 0
  const emptyActionLabel = filter === 'ALL' || items.length === 0
      ? undefined
      : `查看全部 ${items.length} 项`
  const handleEmptyAction = () => setFilter('ALL')

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerTabPageHeader
        title="维修服务"
        eyebrow={tenantName || '当前小区'}
        tone="service"
      />
      <OwnerStickyFilter stuck={filterStuck}>
        <OwnerSegmentedControl value={filter} options={filterOptions} tone="floating" onChange={setFilter} />
      </OwnerStickyFilter>

      <View className="flex-1" style={{ minHeight: 0 }}>
        {/* 新报修是独立于列表查询的主操作，固定放在内容顶部，避免异常状态遮挡入口。 */}
        <View style={{ padding: '14rpx 32rpx 0' }}>
          <View
            onClick={() => Taro.navigateTo({ url: '/pages/owner/repair-submit/index' })}
            ariaRole="button"
            ariaLabel="发起报修"
            className="motion-card flex items-center bg-white"
            style={{
              minHeight: '112rpx',
              padding: '18rpx 20rpx',
              border: '1rpx solid #DDE5EF',
              borderRadius: '16rpx',
              boxShadow: '0 14rpx 34rpx -28rpx rgba(24,50,84,0.5)',
              gap: '18rpx'
            }}
          >
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '72rpx', height: '72rpx', borderRadius: '16rpx', backgroundColor: '#FFF0DF' }}
            >
              <MiniIcon name="wrench" size={36} color="#B75C12" />
            </View>
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text style={{ display: 'block', color: '#172238', fontSize: '28rpx', fontWeight: 700 }}>发起报修</Text>
              <Text style={{ display: 'block', marginTop: '5rpx', color: '#647184', fontSize: '22rpx' }}>
                提交问题，后续在本页跟进处理进度
              </Text>
            </View>
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '58rpx', height: '58rpx', borderRadius: '14rpx', backgroundColor: '#1B4F9C' }}
            >
              <MiniIcon name="plus" size={28} color="#FFFFFF" />
            </View>
          </View>
        </View>

        <View
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '18rpx 32rpx calc(200rpx + env(safe-area-inset-bottom))'
          }}
        >
          {refreshing && hasAnyRepairData && (
            <View className="motion-skeleton" style={{ height: '4rpx', marginBottom: '12rpx', borderRadius: '999rpx', backgroundColor: '#B9CBE3' }} />
          )}
          {dataNotice && !(loadError && !hasAnyRepairData) && (
            <OwnerInlineNotice message={dataNotice} onRetry={() => { void reload() }} />
          )}
          {loading ? (
            <CardListSkeleton count={3} cardHeight="210rpx" />
          ) : (
            <>
              {loadError && !hasAnyRepairData ? (
                <OwnerEmptyState
                  icon="alert"
                  title="报修记录暂时无法加载"
                  description="请检查网络或后端服务后重试，已有报修记录不会因本次加载失败而丢失。"
                  iconColor="#A45C10"
                  iconBackground="#FFF0D7"
                  actionLabel="重新加载"
                  onAction={() => void reload()}
                  variant="error"
                />
              ) : (
                <>
                  {visibleProjectVotingTasks.length > 0 && (
                    <View style={{ marginBottom: '26rpx' }}>
                      <View className="flex items-center justify-between" style={{ margin: '0 2rpx 8rpx' }}>
                        <View className="flex items-center" style={{ gap: '9rpx' }}>
                          <MiniIcon name="vote" size={26} color="#1B4F9C" />
                          <Text style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238' }}>维修项目待办</Text>
                        </View>
                        <Text style={{ color: '#8A430A', fontSize: '21rpx', fontWeight: 600 }}>{visibleProjectVotingTasks.length} 项</Text>
                      </View>
                      <Text style={{ display: 'block', margin: '0 2rpx 13rpx', color: '#647184', fontSize: '21rpx', lineHeight: 1.5 }}>
                        表决统一在“投票”中办理；这里保留与维修项目关联的快捷入口。
                      </Text>
                      <View className="flex flex-col" style={{ gap: '14rpx' }}>
                        {visibleProjectVotingTasks.map((group) => {
                          const { task } = group
                          const taskStatus = votingTaskStatus(task)
                          const actionLabel = votingShortcutActionLabel(repairVotingStage(task))
                          return (
                          <View
                            key={task.projectId}
                            className="motion-card bg-white"
                            onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-decision/index?projectId=${task.projectId}` })}
                            style={{ padding: '22rpx 24rpx', border: '1rpx solid #D9E3F1', borderLeft: '6rpx solid #1B4F9C', borderRadius: '16rpx' }}
                          >
                            <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                              <Text className="flex-1" style={{ fontSize: '28rpx', fontWeight: 700, color: '#172238', lineHeight: 1.45 }}>{task.projectName}</Text>
                              <View className="flex items-center" style={{ gap: '8rpx', flexShrink: 0 }}>
                                <Text style={{ fontSize: '21rpx', fontWeight: 700, color: taskStatus.color }}>{actionLabel}</Text>
                                <MiniIcon name="chevron-right" size={24} color="#748094" />
                              </View>
                            </View>
                            <View className="flex items-center" style={{ marginTop: '12rpx', gap: '10rpx' }}>
                              <Text style={{ fontSize: '21rpx', fontWeight: 700, color: taskStatus.color }}>{taskStatus.label}</Text>
                              <Text style={{ fontSize: '22rpx', color: '#5A6677', lineHeight: 1.6 }}>{VOTING_MODE_LABEL[task.collectionMode]}</Text>
                            </View>
                            <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '21rpx', color: '#7A8595' }}>{repairVotingPropertyLabel(group)} · {task.projectNo}</Text>
                          </View>
                          )
                        })}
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
                </>
              )}

              {!loadError && filteredItems.length === 0 && visibleProjectVotingTasks.length === 0 && visibleAcceptanceTasks.length === 0 ? (
                <OwnerEmptyState
                  icon="wrench"
                  title={filter === 'ALL' ? '暂无报修记录' : filter === 'ACTIVE' ? '暂无处理中的报修' : '暂无已结束的报修'}
                  description={items.length === 0
                    ? '公共区域或名下房屋出现问题时，可发起报修并在这里跟进处理记录。'
                    : '当前筛选下没有记录，可查看全部报修了解其他处理阶段。'}
                  iconColor="#B75C12"
                  iconBackground="#FFF0DF"
                  actionLabel={emptyActionLabel}
                  onAction={emptyActionLabel ? handleEmptyAction : undefined}
                />
              ) : (
                <View className="flex flex-col" style={{ gap: '16rpx' }}>
                  {filteredItems.map((order) => {
                    const hasOnlineDecision = pendingWorkOrderIds.has(order.workOrderId)
                    const statusColor = REPAIR_STATUS_COLOR[order.status]
                    return (
                      <View
                        key={order.workOrderId}
                        className="motion-card bg-white"
                        onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-detail/index?id=${order.workOrderId}` })}
                        style={{
                          padding: '23rpx 24rpx',
                          borderRadius: '16rpx',
                          border: '1rpx solid #E1E7EF',
                          borderLeft: `5rpx solid ${statusColor}`,
                          boxShadow: '0 14rpx 34rpx -28rpx rgba(24,50,84,0.5)'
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
    </View>
  )
}
