// 关联业务：业主查看本人及名下房屋公共维修工单，并从列表直接进入进度、表决与验收流程。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import {
  formatRepairPlace,
  isRepairClosed,
  listMyRepairLocalDecisions,
  listMyRepairProjectAcceptanceTasks,
  listMyRepairs,
  REPAIR_STATUS_LABEL,
  type RepairOwnerLocalDecision,
  type RepairProjectAcceptanceTask,
  type RepairWorkOrder
} from '@/lib/repair'
import { formatRepairDate, REPAIR_STATUS_COLOR } from '@/lib/repair-view'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import useStore from '@/lib/store'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'
import OwnerRepairProgress from '@/components/common/OwnerRepairProgress'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'

export default function OwnerRepairList() {
  const isOwner = useStore((state) => state.user?.identity_type === 'C_USER')
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [localDecisions, setLocalDecisions] = useState<RepairOwnerLocalDecision[]>([])
  const [acceptanceTasks, setAcceptanceTasks] = useState<RepairProjectAcceptanceTask[]>([])
  const [loading, setLoading] = useState(true)

  async function reload() {
    setLoading(true)
    try {
      const [repairs, decisions, projectAcceptances] = await Promise.all([
        listMyRepairs(),
        listMyRepairLocalDecisions(),
        isOwner ? listMyRepairProjectAcceptanceTasks() : Promise.resolve([])
      ])
      setItems(repairs)
      setLocalDecisions(decisions)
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

  const activeCount = items.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length
  const pendingWorkOrderIds = new Set(localDecisions.map((decision) => decision.workOrderId))

  return (
    <View className="min-h-screen flex flex-col motion-screen-enter" style={{ backgroundColor: '#F4F6FA' }}>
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
            <CardListSkeleton count={3} cardHeight="224rpx" />
          ) : (
            <>
              {acceptanceTasks.length > 0 && (
                <View style={{ marginBottom: '30rpx' }}>
                  <View className="flex items-center" style={{ gap: '10rpx', margin: '0 8rpx 14rpx' }}>
                    <MiniIcon name="task" size={28} color="#1B4F9C" />
                    <Text style={{ fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>待我验收</Text>
                  </View>
                  <View className="flex flex-col" style={{ gap: '18rpx' }}>
                    {acceptanceTasks.map((task) => (
                      <View
                        key={task.projectId}
                        className="motion-card bg-white"
                        hoverClass="repair-card-hover"
                        onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-acceptance/index?projectId=${task.projectId}` })}
                        style={{ padding: '28rpx', borderRadius: '24rpx', borderLeft: '8rpx solid #1B4F9C' }}
                      >
                        <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
                          <Text className="flex-1" style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230', lineHeight: 1.45 }}>{task.projectName}</Text>
                          <View className="flex items-center" style={{ gap: '8rpx', flexShrink: 0 }}>
                            <Text style={{ fontSize: '23rpx', fontWeight: 600, color: task.currentSubmission ? '#2E9E5B' : '#D97706' }}>{task.currentSubmission ? '已提交' : '待处理'}</Text>
                            <MiniIcon name="chevron-right" size={28} color="#A2ABB8" />
                          </View>
                        </View>
                        <Text style={{ display: 'block', marginTop: '16rpx', fontSize: '24rpx', color: '#5A6677' }}>
                          第 {task.round.roundNo} 轮 · 已有 {task.summary.participatingAffectedOwnerCount} 名受影响业主参与，最低 {task.policy.minimumAffectedOwnerParticipants} 名
                        </Text>
                        <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#8A93A2' }}>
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

              {items.length === 0 ? (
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
                    className="motion-card bg-white"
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

                    <OwnerRepairProgress status={order.status} compact />
                  </View>
                    )
                  })}
                </View>
              )}
            </>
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
        className="motion-press"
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
