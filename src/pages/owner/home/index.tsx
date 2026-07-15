// 关联业务：业主按当前小区查看真实议题与报修状态，并通过后端校验安全切换名下多个小区。
import { ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import MockStatusBar, { getMiniProgramCapsuleRightInset } from '@/components/common/MockStatusBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import { switchOwnerTenant } from '@/lib/auth'
import {
  listMyPropertyPortfolio,
  ownerPropertyCommunity,
  ownerPropertyTitle,
  type OwnerProperty
} from '@/lib/owner-properties'
import {
  getLatestPublishedMaintenanceFundSummary,
  type OwnerMaintenanceFundSummary
} from '@/lib/owner-finance'
import { listOwnerSubjects, type OwnerSubject } from '@/lib/owner-voting'
import { isRepairClosed, listMyRepairs, type RepairWorkOrder } from '@/lib/repair'
import useStore from '@/lib/store'

const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#B83A3A', soft: '#FBEAEA' },
  ELECTION: { label: '业委会选举', color: '#0B7480', soft: '#E2F4F5' }
} as const

const HOME_COLOR = {
  primary: '#1B4F9C',
  primarySoft: '#EAF1FB',
  page: '#F4F6FA',
  text: '#1A2230',
  secondaryText: '#5A6677',
  line: '#E1E7EF'
} as const

interface CommunityGroup {
  tenantId: number
  name: string
  properties: OwnerProperty[]
}

interface RemoteValue<T> {
  data: T
  loaded: boolean
  error: string | null
}

type LoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

interface PriorityTaskProps {
  title: string
  detail: string
  icon: MiniIconName
  color: string
  soft: string
  badge?: string
  onClick: () => void
}

interface FinanceSummaryProps {
  finance: RemoteValue<OwnerMaintenanceFundSummary | null>
  currentTenantId: number | null
}

function initialRemote<T>(data: T): RemoteValue<T> {
  return { data, loaded: false, error: null }
}

async function settle<T>(loader: () => Promise<T>): Promise<LoadResult<T>> {
  try {
    return { ok: true, data: await loader() }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '数据加载失败' }
  }
}

function groupPropertiesByCommunity(properties: OwnerProperty[]): CommunityGroup[] {
  const groups = new Map<number, CommunityGroup>()

  properties.forEach((property) => {
    const existing = groups.get(property.tenantId)
    if (existing) {
      existing.properties.push(property)
      return
    }
    groups.set(property.tenantId, {
      tenantId: property.tenantId,
      name: ownerPropertyCommunity(property),
      properties: [property]
    })
  })

  return [...groups.values()]
}

function fmtDeadline(iso: string | null): string {
  if (!iso) return '未设置截止时间'
  const remaining = new Date(iso).getTime() - Date.now()
  if (remaining <= 0) return '已截止'
  const days = Math.floor(remaining / 86400000)
  if (days >= 1) return `剩 ${days} 天`
  const hours = Math.floor(remaining / 3600000)
  return hours >= 1 ? `剩 ${hours} 小时` : '不到 1 小时'
}

function subjectDetailUrl(subject: OwnerSubject): string {
  return subject.subjectType === 'ELECTION'
    ? `/pages/owner/election/index?id=${subject.subjectId}`
    : `/pages/owner/voting-detail/index?id=${subject.subjectId}`
}

function formatMoney(amount: number | string | undefined): string {
  const value = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(value)) return '未披露'
  if (Math.abs(value) >= 10000) return '¥' + (value / 10000).toFixed(2) + '万'
  return '¥' + value.toFixed(2)
}

function formatPublishedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '已公示'
  return String(date.getFullYear()) + '年' + String(date.getMonth() + 1) + '月' + String(date.getDate()) + '日'
}

function findNextVotingSubject(subjects: OwnerSubject[]): OwnerSubject | null {
  return subjects
    .slice()
    .sort((left, right) => {
      const leftTime = left.voteEndAt ? Date.parse(left.voteEndAt) : Number.MAX_SAFE_INTEGER
      const rightTime = right.voteEndAt ? Date.parse(right.voteEndAt) : Number.MAX_SAFE_INTEGER
      return leftTime - rightTime
    })[0] ?? null
}

function PriorityTask({ title, detail, icon, color, soft, badge, onClick }: PriorityTaskProps) {
  return (
    <View
      className="motion-press flex items-center"
      onClick={onClick}
      style={{
        minWidth: 0,
        minHeight: '112rpx',
        padding: '20rpx 22rpx',
        gap: '16rpx'
      }}
    >
      <View
        className="flex items-center justify-center"
        style={{ flexShrink: 0, width: '48rpx', height: '48rpx', borderRadius: '12rpx', backgroundColor: soft }}
      >
        <MiniIcon name={icon} size={26} color={color} />
      </View>
      <View className="flex-1" style={{ minWidth: 0 }}>
        <View className="flex items-center" style={{ gap: '8rpx' }}>
          <Text
            style={{
              flex: 1,
              minWidth: 0,
              color: HOME_COLOR.text,
              fontSize: '26rpx',
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {title}
          </Text>
          {badge && (
            <Text style={{ flexShrink: 0, padding: '3rpx 8rpx', borderRadius: '6rpx', backgroundColor: soft, color, fontSize: '20rpx', fontWeight: 700 }}>
              {badge}
            </Text>
          )}
        </View>
        <Text
          style={{
            display: 'block',
            marginTop: '4rpx',
            color: HOME_COLOR.secondaryText,
            fontSize: '22rpx',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {detail}
        </Text>
      </View>
      <MiniIcon name="chevron-right" size={24} color="#6B7687" stroke={2.3} />
    </View>
  )
}

function FinanceSummary({ finance, currentTenantId }: FinanceSummaryProps) {
  const summary = finance.data
  const summaryStatus = currentTenantId == null
    ? '请选择小区后查看'
    : !finance.loaded && !finance.error
      ? '正在同步最近一期公示数据'
      : finance.error
        ? '资金摘要暂不可用'
        : summary
          ? summary.period + ' · ' + formatPublishedDate(summary.publishedAt)
          : '暂无已公示资金摘要'
  const emptyHint = currentTenantId == null
    ? '切换小区后可查看已公示摘要。'
    : finance.error
      ? '可使用页面顶部入口重新加载。'
      : !finance.loaded
        ? '正在准备已公示摘要。'
        : '公示后会在这里汇总展示。'

  return (
    <View
      className="bg-white"
      style={{
        padding: '22rpx',
        border: '1rpx solid ' + HOME_COLOR.line,
        borderRadius: '16rpx'
      }}
    >
      <View className="flex items-center" style={{ gap: '12rpx' }}>
        <View
          className="flex items-center justify-center"
          style={{ flexShrink: 0, width: '46rpx', height: '46rpx', borderRadius: '12rpx', backgroundColor: '#EAF1FB' }}
        >
          <MiniIcon name="wallet" size={25} color={HOME_COLOR.primary} />
        </View>
        <View className="flex-1" style={{ minWidth: 0 }}>
          <Text style={{ display: 'block', color: HOME_COLOR.text, fontSize: '25rpx', fontWeight: 600 }}>最近一期已公示收支</Text>
          <Text
            style={{
              display: 'block',
              marginTop: '3rpx',
              color: HOME_COLOR.secondaryText,
              fontSize: '21rpx',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {summaryStatus}
          </Text>
        </View>
      </View>
      {summary ? (
        <View className="flex" style={{ marginTop: '20rpx' }}>
          <View className="flex-1">
            <Text style={{ display: 'block', color: HOME_COLOR.secondaryText, fontSize: '22rpx' }}>本期入账</Text>
            <Text style={{ display: 'block', marginTop: '6rpx', color: '#197A5A', fontSize: '30rpx', fontWeight: 700 }}>
              {formatMoney(summary.inflowAmount)}
            </Text>
          </View>
          <View style={{ width: '1rpx', backgroundColor: HOME_COLOR.line }} />
          <View className="flex-1" style={{ paddingLeft: '22rpx' }}>
            <Text style={{ display: 'block', color: HOME_COLOR.secondaryText, fontSize: '22rpx' }}>本期支出</Text>
            <Text style={{ display: 'block', marginTop: '6rpx', color: '#B45220', fontSize: '30rpx', fontWeight: 700 }}>
              {formatMoney(summary.outflowAmount)}
            </Text>
          </View>
        </View>
      ) : (
        <View className="flex items-center" style={{ marginTop: '18rpx', gap: '8rpx' }}>
          <MiniIcon name="info" size={21} color="#738890" />
          <Text style={{ color: HOME_COLOR.secondaryText, fontSize: '22rpx' }}>{emptyHint}</Text>
        </View>
      )}
    </View>
  )
}

/** 已授权业主首页只呈现后端房产、议题和报修事实，不用占位数据模拟业务结果。 */
function AuthenticatedOwnerHome() {
  const user = useStore((state) => state.user)
  const activeOpid = useStore((state) => state.activeOpid)
  const setActiveOpid = useStore((state) => state.setActiveOpid)
  const setSession = useStore((state) => state.setSession)
  const [portfolio, setPortfolio] = useState<RemoteValue<OwnerProperty[]>>(initialRemote([]))
  const [subjects, setSubjects] = useState<RemoteValue<OwnerSubject[]>>(initialRemote([]))
  const [repairs, setRepairs] = useState<RemoteValue<RepairWorkOrder[]>>(initialRemote([]))
  const [finance, setFinance] = useState<RemoteValue<OwnerMaintenanceFundSummary | null>>(initialRemote(null))
  const [refreshing, setRefreshing] = useState(false)

  async function reload(tenantIdOverride?: number) {
    setRefreshing(true)
    const portfolioResult = await settle(listMyPropertyPortfolio)
    let activeTenantId = tenantIdOverride ?? user?.tenant_id ?? null

    if (portfolioResult.ok) {
      setPortfolio({ data: portfolioResult.data, loaded: true, error: null })
      const communityGroups = groupPropertiesByCommunity(portfolioResult.data)
      const currentTenantStillOwned = activeTenantId != null
        && communityGroups.some((group) => group.tenantId === activeTenantId)

      // 房产绑定会由后端更新 last_active_tenant_id，但旧 JWT 仍可能没有租户上下文。
      // 仅在唯一小区时自动调用后端切换接口重签 token；多小区必须由业主主动选择，避免前端擅自决定小区上下文。
      const recoveryGroup = !currentTenantStillOwned && communityGroups.length === 1
        ? communityGroups[0]
        : null
      if (recoveryGroup && tenantIdOverride !== recoveryGroup.tenantId) {
        try {
          const switched = await switchOwnerTenant(recoveryGroup.tenantId)
          setSession(switched.session)
          activeTenantId = switched.activeTenantId
          const switchedProperty = recoveryGroup.properties.find((property) => switched.activeOpids.includes(property.opid))
            ?? recoveryGroup.properties[0]
          setActiveOpid(switchedProperty?.opid ?? null)
        } catch {
          // 组合房产只用于候选展示，切换授权必须由后端再次核验；失败时保留未关联状态。
        }
      }

      const currentProperties = activeTenantId == null
        ? []
        : portfolioResult.data.filter((property) => property.tenantId === activeTenantId)
      const selected = currentProperties.find((property) => property.opid === activeOpid) ?? currentProperties[0]
      setActiveOpid(selected?.opid ?? null)
    } else {
      setPortfolio((current) => ({ ...current, error: portfolioResult.error }))
    }

    const [subjectResult, repairResult, financeResult] = await Promise.all([
      settle(async () => {
        const items = await listOwnerSubjects({ size: 100 })
        return items.filter((item) => item.status === 'VOTING')
      }),
      settle(listMyRepairs),
      activeTenantId == null
        ? Promise.resolve<LoadResult<OwnerMaintenanceFundSummary | null>>({ ok: true, data: null })
        : settle(getLatestPublishedMaintenanceFundSummary)
    ])

    if (subjectResult.ok) {
      setSubjects({ data: subjectResult.data, loaded: true, error: null })
    } else {
      setSubjects((current) => ({ ...current, error: subjectResult.error }))
    }

    if (repairResult.ok) {
      setRepairs({ data: repairResult.data, loaded: true, error: null })
    } else {
      setRepairs((current) => ({ ...current, error: repairResult.error }))
    }

    if (financeResult.ok) {
      setFinance({ data: financeResult.data, loaded: true, error: null })
    } else {
      setFinance((current) => ({ ...current, error: financeResult.error }))
    }
    setRefreshing(false)
  }

  useDidShow(() => {
    void reload()
  })

  usePullDownRefresh(async () => {
    await reload()
    Taro.stopPullDownRefresh()
  })

  const currentTenantId = user?.tenant_id ?? null
  const communityGroups = groupPropertiesByCommunity(portfolio.data)
  const currentProperties = currentTenantId == null
    ? []
    : portfolio.data.filter((property) => property.tenantId === currentTenantId)
  const activeProperty = currentProperties.find((property) => property.opid === activeOpid) ?? currentProperties[0]
  const canSwitchCommunity = portfolio.loaded && !portfolio.error && communityGroups.length > 1
  const canOpenServiceScope = canSwitchCommunity || currentTenantId != null
  const authLevel = user?.auth_level ?? 1
  const pendingRepairCount = repairs.data.filter(
    (item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED'
  ).length
  const emergencyRepairCount = repairs.data.filter((item) => item.status.startsWith('EMERGENCY_')).length
  const normalPendingRepairCount = Math.max(0, pendingRepairCount - emergencyRepairCount)
  const nextVotingSubject = subjects.loaded && !subjects.error ? findNextVotingSubject(subjects.data) : null
  const hasDataIssue = Boolean(portfolio.error || subjects.error || repairs.error || finance.error)
  const taskDataSyncing = (!subjects.loaded && !subjects.error) || (!repairs.loaded && !repairs.error)
  const communityName = activeProperty
    ? ownerPropertyCommunity(activeProperty)
    : user?.tenant_name?.trim() || '当前小区'
  const propertyName = activeProperty
    ? ownerPropertyTitle(activeProperty)
    : portfolio.loaded
      ? '未关联房产'
      : '房产信息同步中'
  const priorityTasks: PriorityTaskProps[] = []

  if (repairs.loaded && !repairs.error && emergencyRepairCount > 0) {
    priorityTasks.push({
      title: '紧急报修待跟进',
      detail: '当前有 ' + String(emergencyRepairCount) + ' 项需要关注',
      icon: 'alert',
      color: '#B83A3A',
      soft: '#FBEAEA',
      badge: '紧急',
      onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' })
    })
  }

  if (authLevel < 3) {
    priorityTasks.push({
      title: '完成高级实名认证',
      detail: '重大决议投票需通过刷脸核验',
      icon: 'shield',
      color: '#A45C10',
      soft: '#FFF0D7',
      badge: '需认证',
      onClick: () => {
        void Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })
      }
    })
  }

  if (nextVotingSubject) {
    priorityTasks.push({
      title: nextVotingSubject.title,
      detail: '公开表决 · ' + fmtDeadline(nextVotingSubject.voteEndAt),
      icon: 'vote',
      color: HOME_COLOR.primary,
      soft: HOME_COLOR.primarySoft,
      badge: subjects.data.length > 1 ? '共 ' + String(subjects.data.length) + ' 项' : '待表决',
      onClick: () => {
        void Taro.navigateTo({ url: subjectDetailUrl(nextVotingSubject) })
      }
    })
  }

  if (repairs.loaded && !repairs.error && normalPendingRepairCount > 0) {
    priorityTasks.push({
      title: '跟进中报修',
      detail: '当前有 ' + String(normalPendingRepairCount) + ' 项等待处理进展',
      icon: 'wrench',
      color: '#B75C12',
      soft: '#FFF0DF',
      badge: '报修',
      onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' })
    })
  }

  const taskCount = (subjects.loaded && !subjects.error ? subjects.data.length : 0)
    + (repairs.loaded && !repairs.error ? pendingRepairCount : 0)
    + (authLevel < 3 ? 1 : 0)
  const prioritySummary = taskDataSyncing || refreshing
    ? '正在同步当前服务范围'
    : hasDataIssue
      ? taskCount > 0
        ? String(taskCount) + ' 项待处理 · 部分数据暂不可用'
        : '部分数据暂不可用'
      : taskCount > 0
        ? String(taskCount) + ' 项需要关注'
        : '当前暂无待处理事项'
  const capsuleRightInset = getMiniProgramCapsuleRightInset()

  async function selectCommunity() {
    if (!canSwitchCommunity) return

    let tapIndex: number
    try {
      const action = await Taro.showActionSheet({
        itemList: communityGroups.map((group) => `${group.name} · ${group.properties.length} 套房产`)
      })
      tapIndex = action.tapIndex
    } catch {
      // 关闭系统选择面板不代表业务失败，无需打扰用户。
      return
    }

    const selectedGroup = communityGroups[tapIndex]
    if (!selectedGroup) return

    if (selectedGroup.tenantId === currentTenantId) {
      const selectedProperty = selectedGroup.properties.find((item) => item.opid === activeOpid)
        ?? selectedGroup.properties[0]
      setActiveOpid(selectedProperty?.opid ?? null)
      if (selectedGroup.properties.length > 1) {
        await Taro.navigateTo({
          url: `/pages/owner/property-list/index?tenantId=${selectedGroup.tenantId}`
        })
      }
      return
    }

    Taro.showLoading({ title: '正在切换', mask: true })
    try {
      const switched = await switchOwnerTenant(selectedGroup.tenantId)
      setSession(switched.session)
      const selectedProperty = selectedGroup.properties.find((property) => switched.activeOpids.includes(property.opid))
      setActiveOpid(selectedProperty?.opid ?? switched.activeOpids[0] ?? null)
      // 切换 token 后先清空旧租户状态，避免新请求完成前短暂展示原小区数据。
      setSubjects(initialRemote([]))
      setRepairs(initialRemote([]))
      setFinance(initialRemote(null))

      if (selectedGroup.properties.length > 1) {
        await Taro.navigateTo({
          url: `/pages/owner/property-list/index?tenantId=${switched.activeTenantId}`
        })
        return
      }

      await reload(switched.activeTenantId)
      Taro.showToast({ title: `已切换至${selectedGroup.name}`, icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '小区切换失败', icon: 'none' })
    } finally {
      Taro.hideLoading()
    }
  }

  function openCurrentProperty() {
    if (currentTenantId == null) return
    void Taro.navigateTo({
      url: '/pages/owner/property-list/index?tenantId=' + currentTenantId
    })
  }

  function openServiceScope() {
    if (canSwitchCommunity) {
      void selectCommunity()
      return
    }
    openCurrentProperty()
  }

  return (
    <ScrollView
      scrollY
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: HOME_COLOR.page, paddingBottom: '260rpx' }}
    >
      <View style={{ backgroundColor: HOME_COLOR.page }}>
        <MockStatusBar />
        <View
          className="motion-nav-enter flex items-center"
          style={{ height: '88rpx', padding: '0 32rpx', paddingRight: capsuleRightInset }}
        >
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>我的社区</Text>
        </View>
      </View>

      <View style={{ padding: '8rpx 32rpx 0' }}>
        <View
          onClick={canOpenServiceScope ? openServiceScope : undefined}
          className={(canOpenServiceScope ? 'motion-press ' : '') + 'motion-stagger motion-stagger-1 bg-white flex items-center'}
          style={{
            minHeight: '118rpx',
            padding: '18rpx 20rpx',
            border: '1rpx solid ' + HOME_COLOR.line,
            borderRadius: '16rpx',
            gap: '16rpx'
          }}
        >
          <View
            className="flex items-center justify-center"
            style={{ flexShrink: 0, width: '56rpx', height: '56rpx', borderRadius: '14rpx', backgroundColor: HOME_COLOR.primarySoft }}
          >
            <MiniIcon name="building" size={30} color={HOME_COLOR.primary} />
          </View>
          <View className="flex-1" style={{ minWidth: 0 }}>
            <Text
              style={{
                display: 'block',
                color: HOME_COLOR.text,
                fontSize: '29rpx',
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {communityName}
            </Text>
            <View className="flex items-center" style={{ minWidth: 0, marginTop: '6rpx', gap: '6rpx' }}>
              <MiniIcon name="home" size={22} color="#567080" />
              <Text
                style={{
                  flex: 1,
                  minWidth: 0,
                  color: HOME_COLOR.secondaryText,
                  fontSize: '23rpx',
                  fontWeight: 400,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {propertyName}
              </Text>
            </View>
          </View>
          {canOpenServiceScope && (
            <View className="flex items-center" style={{ flexShrink: 0, gap: '2rpx' }}>
              <Text style={{ color: HOME_COLOR.primary, fontSize: '22rpx', fontWeight: 600 }}>
                {canSwitchCommunity ? '切换' : '查看'}
              </Text>
              <MiniIcon name="chevron-right" size={22} color={HOME_COLOR.primary} stroke={2.4} />
            </View>
          )}
        </View>
      </View>

      <View style={{ padding: '16rpx 32rpx 0' }}>
        {hasDataIssue && (
          <View
            onClick={refreshing ? undefined : () => void reload()}
            className={(refreshing ? '' : 'motion-press ') + 'flex items-center'}
            style={{
              padding: '16rpx 18rpx',
              border: '1rpx solid #ECD7AE',
              borderRadius: '14rpx',
              backgroundColor: '#FFF9ED',
              gap: '12rpx'
            }}
          >
            <MiniIcon name="alert" size={24} color="#A45C10" />
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text style={{ display: 'block', color: '#70400F', fontSize: '23rpx', fontWeight: 600 }}>部分数据暂不可用</Text>
              <Text style={{ display: 'block', marginTop: '2rpx', color: '#76552D', fontSize: '21rpx' }}>已保留可继续处理的事项</Text>
            </View>
            {!refreshing && (
              <View className="flex items-center" style={{ flexShrink: 0, gap: '2rpx' }}>
                <Text style={{ color: '#9A4D0C', fontSize: '22rpx', fontWeight: 600 }}>重新加载</Text>
                <MiniIcon name="refresh" size={21} color="#9A4D0C" />
              </View>
            )}
          </View>
        )}

        <View style={{ marginTop: hasDataIssue ? '28rpx' : '8rpx', marginBottom: '14rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '30rpx', fontWeight: 700 }}>待处理</Text>
          <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>
            {prioritySummary}
          </Text>
        </View>
        {priorityTasks.length > 0 ? (
          <View
            className="motion-stagger motion-stagger-2 bg-white"
            style={{ borderRadius: '16rpx', border: '1rpx solid ' + HOME_COLOR.line, overflow: 'hidden' }}
          >
            {priorityTasks.map((task, index) => (
              <View key={task.title} style={{ borderTop: index > 0 ? '1rpx solid ' + HOME_COLOR.line : 'none' }}>
                <PriorityTask {...task} />
              </View>
            ))}
          </View>
        ) : (
          <View
            className="bg-white flex items-center"
            style={{ minHeight: '96rpx', padding: '18rpx 22rpx', borderRadius: '16rpx', border: '1rpx solid ' + HOME_COLOR.line, gap: '12rpx' }}
          >
            <MiniIcon name="info" size={24} color="#738890" />
            <Text style={{ color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>
              {taskDataSyncing ? '正在同步待办事项' : hasDataIssue ? '待办将在数据恢复后显示' : '当前暂无待处理事项'}
            </Text>
          </View>
        )}

        <View style={{ marginTop: '30rpx', marginBottom: '14rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '30rpx', fontWeight: 700 }}>专项维修资金</Text>
          <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>
            仅展示当前小区已公示的最近一期收支
          </Text>
        </View>
        <View className="motion-stagger motion-stagger-3">
          <FinanceSummary finance={finance} currentTenantId={currentTenantId} />
        </View>

        <View className="flex items-end justify-between" style={{ marginTop: '30rpx', marginBottom: '14rpx' }}>
          <View>
            <Text style={{ color: HOME_COLOR.text, fontSize: '30rpx', fontWeight: 700 }}>进行中议题</Text>
            <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>
              当前小区公开表决
            </Text>
          </View>
          <View
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
            className="motion-press flex items-center"
            style={{ gap: '2rpx', padding: '8rpx 0 8rpx 16rpx' }}
          >
            <Text style={{ fontSize: '24rpx', color: HOME_COLOR.primary, fontWeight: 600 }}>全部议题</Text>
            <MiniIcon name="chevron-right" size={22} color={HOME_COLOR.primary} stroke={2.4} />
          </View>
        </View>

        {subjects.error ? (
          <View
            className="bg-white flex items-center"
            style={{ minHeight: '88rpx', padding: '18rpx 22rpx', border: '1rpx solid ' + HOME_COLOR.line, borderRadius: '16rpx', gap: '12rpx' }}
          >
            <MiniIcon name="info" size={24} color="#738890" />
            <Text style={{ color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>议题暂不可用，可在页面顶部重新加载。</Text>
          </View>
        ) : !subjects.loaded ? (
          <View className="bg-white flex items-center" style={{ minHeight: '88rpx', padding: '18rpx 22rpx', border: '1rpx solid ' + HOME_COLOR.line, borderRadius: '16rpx', gap: '12rpx' }}>
            <MiniIcon name="refresh" size={24} color="#738890" />
            <Text style={{ color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>正在同步进行中议题</Text>
          </View>
        ) : subjects.data.length === 0 ? (
          <View
            className="bg-white flex flex-col items-center"
            style={{ padding: '28rpx 0', border: '1rpx solid ' + HOME_COLOR.line, borderRadius: '16rpx' }}
          >
            <MiniIcon name="vote" size={30} color="#738890" />
            <Text style={{ marginTop: '8rpx', color: HOME_COLOR.secondaryText, fontSize: '22rpx' }}>当前小区暂无进行中的议题</Text>
          </View>
        ) : (
          <View className="bg-white" style={{ border: `1rpx solid ${HOME_COLOR.line}`, borderRadius: '16rpx', overflow: 'hidden' }}>
            {subjects.data.slice(0, 3).map((subject, index) => {
              const meta = TYPE_META[subject.subjectType]
              return (
                <View
                  key={subject.subjectId}
                  onClick={() => Taro.navigateTo({ url: subjectDetailUrl(subject) })}
                  className="motion-card"
                  style={{ padding: '20rpx 22rpx', borderTop: index > 0 ? `1rpx solid ${HOME_COLOR.line}` : 'none' }}
                >
                  <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <View style={{ display: 'inline-flex', padding: '4rpx 12rpx', borderRadius: '8rpx', backgroundColor: meta.soft }}>
                        <Text style={{ fontSize: '22rpx', color: meta.color, fontWeight: 700 }}>{meta.label}</Text>
                      </View>
                      <Text
                        style={{ display: 'block', marginTop: '10rpx', color: HOME_COLOR.text, fontSize: '26rpx', fontWeight: 600, lineHeight: 1.45 }}
                      >
                        {subject.title}
                      </Text>
                    </View>
                    <MiniIcon name="chevron-right" size={26} color="#6B7687" stroke={2.2} />
                  </View>
                  <View className="flex items-center" style={{ gap: '6rpx', marginTop: '12rpx' }}>
                    <MiniIcon name="clock" size={21} color="#A9500D" stroke={2} />
                    <Text style={{ fontSize: '22rpx', color: '#8A430A' }}>{fmtDeadline(subject.voteEndAt)}</Text>
                  </View>
                </View>
              )
            })}
          </View>
        )}
      </View>
    </ScrollView>
  )
}

/**
 * 未授权用户可先浏览小程序首页，但不加载任何本人事务或房产数据。
 * 身份资料、报修记录与表决资格始终等用户在“我的”完成微信手机号授权后再由后端下发。
 */
function GuestOwnerHome() {
  const capsuleRightInset = getMiniProgramCapsuleRightInset()

  return (
    <ScrollView
      scrollY
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: HOME_COLOR.page, paddingBottom: '260rpx' }}
    >
      <View style={{ backgroundColor: HOME_COLOR.primary }}>
        <MockStatusBar light />
        <View style={{ padding: '12rpx 32rpx 28rpx', paddingRight: capsuleRightInset }}>
          <Text style={{ color: '#FFFFFF', fontSize: '28rpx', fontWeight: 700 }}>盘古 · 业主自治</Text>
          <Text
            style={{ display: 'block', marginTop: '8rpx', color: 'rgba(255,255,255,0.76)', fontSize: '24rpx' }}
          >
            先浏览社区服务，按需授权本人信息
          </Text>
        </View>
      </View>

      <View style={{ padding: '28rpx 32rpx 0' }}>
        <View
          className="motion-card bg-white"
          style={{ padding: '32rpx 28rpx', borderRadius: '18rpx', border: `1rpx solid ${HOME_COLOR.line}` }}
        >
          <View className="flex items-center" style={{ gap: '18rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '72rpx', height: '72rpx', borderRadius: '18rpx', backgroundColor: HOME_COLOR.primarySoft }}
            >
              <MiniIcon name="shield" size={38} color={HOME_COLOR.primary} />
            </View>
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text style={{ display: 'block', color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>
                欢迎来到社区服务
              </Text>
              <Text style={{ display: 'block', marginTop: '8rpx', color: HOME_COLOR.secondaryText, fontSize: '25rpx', lineHeight: 1.55 }}>
                授权微信手机号后，系统会建立基础账户，再按已登记资料匹配您的房产、报修和议事服务。
              </Text>
            </View>
          </View>
          <View
            onClick={() => Taro.switchTab({ url: '/pages/owner/profile/index' })}
            className="motion-press flex items-center justify-center"
            style={{ height: '88rpx', marginTop: '28rpx', borderRadius: '14rpx', backgroundColor: HOME_COLOR.primary, gap: '8rpx' }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: '28rpx', fontWeight: 700 }}>到“我的”授权</Text>
            <MiniIcon name="chevron-right" size={26} color="#FFFFFF" stroke={2.8} />
          </View>
        </View>

        <View style={{ marginTop: '36rpx', marginBottom: '16rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>社区服务</Text>
          <Text style={{ display: 'block', marginTop: '6rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>
            授权后可使用与本人相关的服务
          </Text>
        </View>

        {[
          { icon: 'vote' as const, title: '业主表决', description: '查看本人有资格参与的议题与结果' },
          { icon: 'wrench' as const, title: '物业报修', description: '提交报修并跟进处理进度' },
          { icon: 'home' as const, title: '我的房产', description: '核对已登记的房产与表决代表关系' }
        ].map((item) => (
          <View
            key={item.title}
            onClick={() => Taro.switchTab({ url: '/pages/owner/profile/index' })}
            className="motion-press bg-white flex items-center"
            style={{
              marginTop: '16rpx',
              padding: '24rpx',
              borderRadius: '16rpx',
              border: `1rpx solid ${HOME_COLOR.line}`,
              gap: '18rpx'
            }}
          >
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '56rpx', height: '56rpx', borderRadius: '14rpx', backgroundColor: '#F0F5F7' }}
            >
              <MiniIcon name={item.icon} size={30} color="#345B70" />
            </View>
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text style={{ display: 'block', color: HOME_COLOR.text, fontSize: '28rpx', fontWeight: 600 }}>{item.title}</Text>
              <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '23rpx' }}>{item.description}</Text>
            </View>
            <MiniIcon name="chevron-right" size={26} color="#6B7687" stroke={2.2} />
          </View>
        ))}
      </View>
    </ScrollView>
  )
}

export default function OwnerHome() {
  const user = useStore((state) => state.user)
  return user ? <AuthenticatedOwnerHome /> : <GuestOwnerHome />
}
