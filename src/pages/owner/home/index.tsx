// 关联业务：业主按当前小区查看真实议题与报修状态，并通过后端校验安全切换名下多个小区。
import { Swiper, SwiperItem, Text, View } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { type ReactNode, useEffect, useState } from 'react'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import MockStatusBar from '@/components/common/MockStatusBar'
import OwnerTabPageHeader from '@/components/common/OwnerTabPageHeader'
import env from '@/config/env'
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
import {
  groupRepairVotingTasks,
  repairVotingStage,
  type RepairVotingTaskGroup
} from '@/lib/owner-voting-center'
import { OWNER_TAB_INDEX, useOwnerTabSelection } from '@/lib/owner-tab'
import {
  isRepairClosed,
  listMyRepairProjectVotingTasks,
  listMyRepairs,
  type RepairProjectVotingTask,
  type RepairWorkOrder
} from '@/lib/repair'
import { repairStep } from '@/lib/repair-view'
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

const HOME_HEADER_BACKGROUND = 'linear-gradient(135deg, #123A6D 0%, #1B4F9C 54%, #2669AE 100%)'
const HOME_HEADER_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 48%), linear-gradient(112deg, rgba(255,255,255,0) 42%, rgba(255,255,255,0.08) 100%)'
const HOME_HEADER_GRID = 'linear-gradient(rgba(255,255,255,0.34) 1rpx, transparent 1rpx), linear-gradient(90deg, rgba(255,255,255,0.28) 1rpx, transparent 1rpx)'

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

interface ServiceMetricProps {
  value: string
  label: string
  icon: MiniIconName
  color: string
  divider?: boolean
  onClick?: () => void
}

interface FocusActionCardProps {
  title: string
  detail: string
  icon: MiniIconName
  color: string
  soft: string
  actionLabel?: string
  badge?: string
  onClick?: () => void
}

interface RepairFocusCardProps {
  pendingCount: number
  emergencyCount: number
  stageCounts: [number, number, number]
  onClick: () => void
}

interface CommunityDisclosureRowProps {
  title: string
  detail: string
  caption: string
  icon: MiniIconName
  color: string
  soft: string
  divider?: boolean
  onClick?: () => void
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
  if (subject.assemblyPackage?.packageId) {
    return `/pages/owner/assembly-disclosure/index?packageId=${subject.assemblyPackage.packageId}`
  }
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

function findNextRepairVotingTask(groups: RepairVotingTaskGroup[]): RepairVotingTaskGroup | null {
  return groups
    .slice()
    .sort((left, right) => {
      const leftTime = Date.parse(left.task.voteEndAt)
      const rightTime = Date.parse(right.task.voteEndAt)
      return (Number.isFinite(leftTime) ? leftTime : Number.MAX_SAFE_INTEGER)
        - (Number.isFinite(rightTime) ? rightTime : Number.MAX_SAFE_INTEGER)
    })[0] ?? null
}

function ServiceMetric({ value, label, icon, color, divider, onClick }: ServiceMetricProps) {
  return (
    <View
      className={(onClick ? 'motion-press ' : '') + 'flex flex-1 flex-col items-center justify-center'}
      onClick={onClick}
      style={{
        position: 'relative',
        minWidth: 0,
        height: '154rpx',
        padding: '20rpx 8rpx'
      }}
    >
      {divider && (
        <View
          style={{
            position: 'absolute',
            top: '28rpx',
            bottom: '28rpx',
            left: 0,
            width: '1rpx',
            backgroundColor: HOME_COLOR.line
          }}
        />
      )}
      <View className="flex items-center justify-center" style={{ gap: '10rpx' }}>
        <MiniIcon name={icon} size={31} color={color} />
        <Text style={{ color: HOME_COLOR.text, fontSize: '42rpx', fontWeight: 700, lineHeight: 1.15 }}>
          {value}
        </Text>
      </View>
      <Text
        style={{
          display: 'block',
          width: '100%',
          marginTop: '10rpx',
          color: HOME_COLOR.secondaryText,
          fontSize: '22rpx',
          textAlign: 'center',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
      >
        {label}
      </Text>
    </View>
  )
}

function FocusActionCard({ title, detail, icon, color, soft, actionLabel, badge, onClick }: FocusActionCardProps) {
  return (
    <View
      className={(onClick ? 'motion-card ' : '') + 'bg-white'}
      onClick={onClick}
      style={{
        position: 'relative',
        height: '292rpx',
        padding: '28rpx',
        border: '1rpx solid ' + HOME_COLOR.line,
        borderRadius: '16rpx',
        boxShadow: '0 10rpx 28rpx rgba(28, 52, 84, 0.07)'
      }}
    >
      <View className="flex items-start justify-between" style={{ gap: '20rpx' }}>
        <View
          className="flex items-center justify-center"
          style={{ flexShrink: 0, width: '62rpx', height: '62rpx', borderRadius: '16rpx', backgroundColor: soft }}
        >
          <MiniIcon name={icon} size={33} color={color} />
        </View>
        {badge && (
          <Text style={{ padding: '4rpx 10rpx', borderRadius: '8rpx', backgroundColor: soft, color, fontSize: '20rpx', fontWeight: 700 }}>
            {badge}
          </Text>
        )}
      </View>
      <Text
        style={{
          display: 'block',
          marginTop: '22rpx',
          color: HOME_COLOR.text,
          fontSize: '29rpx',
          fontWeight: 700,
          lineHeight: 1.35,
          maxHeight: '78rpx',
          overflow: 'hidden'
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          display: 'block',
          marginTop: '10rpx',
          color: HOME_COLOR.secondaryText,
          fontSize: '22rpx',
          lineHeight: 1.45,
          maxHeight: '64rpx',
          overflow: 'hidden'
        }}
      >
        {detail}
      </Text>
      {actionLabel && (
        <View className="flex items-center" style={{ position: 'absolute', right: '28rpx', bottom: '24rpx', gap: '4rpx' }}>
          <Text style={{ color, fontSize: '23rpx', fontWeight: 700 }}>{actionLabel}</Text>
          <MiniIcon name="chevron-right" size={22} color={color} />
        </View>
      )}
    </View>
  )
}

function RepairFocusCard({ pendingCount, emergencyCount, stageCounts, onClick }: RepairFocusCardProps) {
  const labels = ['待受理', '处理中', '待确认'] as const

  return (
    <View
      className="motion-card bg-white"
      onClick={onClick}
      style={{
        height: '292rpx',
        padding: '28rpx',
        border: '1rpx solid ' + HOME_COLOR.line,
        borderRadius: '16rpx',
        boxShadow: '0 10rpx 28rpx rgba(28, 52, 84, 0.07)'
      }}
    >
      <View className="flex items-center" style={{ gap: '14rpx' }}>
        <View
          className="flex items-center justify-center"
          style={{ width: '60rpx', height: '60rpx', borderRadius: '16rpx', backgroundColor: emergencyCount > 0 ? '#FBEAEA' : '#E8F7F2' }}
        >
          <MiniIcon name={emergencyCount > 0 ? 'alert' : 'wrench'} size={32} color={emergencyCount > 0 ? '#B83A3A' : '#13876C'} />
        </View>
        <View className="flex-1" style={{ minWidth: 0 }}>
          <Text
            style={{
              display: 'block',
              color: HOME_COLOR.text,
              fontSize: '28rpx',
              fontWeight: 700,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {emergencyCount > 0 ? `${emergencyCount} 项紧急报修待跟进` : `${pendingCount} 项报修处理中`}
          </Text>
          <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '21rpx' }}>
            查看当前房产范围内的处理进度
          </Text>
        </View>
        <View className="flex items-center" style={{ flexShrink: 0, gap: '3rpx' }}>
          <Text style={{ color: HOME_COLOR.primary, fontSize: '21rpx', fontWeight: 700 }}>查看进度</Text>
          <MiniIcon name="chevron-right" size={22} color={HOME_COLOR.primary} />
        </View>
      </View>

      <View className="flex" style={{ marginTop: '28rpx', borderTop: '1rpx solid ' + HOME_COLOR.line, paddingTop: '22rpx' }}>
        {stageCounts.map((count, index) => (
          <View key={labels[index]} className="flex-1" style={{ position: 'relative', minWidth: 0, textAlign: 'center' }}>
            {index > 0 && (
              <View style={{ position: 'absolute', top: '4rpx', bottom: '4rpx', left: 0, width: '1rpx', backgroundColor: HOME_COLOR.line }} />
            )}
            <Text style={{ display: 'block', color: count > 0 ? HOME_COLOR.primary : '#8A93A2', fontSize: '31rpx', fontWeight: 700 }}>
              {count}
            </Text>
            <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '21rpx' }}>
              {labels[index]}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function CommunityDisclosureRow({
  title,
  detail,
  caption,
  icon,
  color,
  soft,
  divider,
  onClick
}: CommunityDisclosureRowProps) {
  return (
    <View
      className={(onClick ? 'motion-press ' : '') + 'flex items-center'}
      onClick={onClick}
      style={{
        minHeight: '136rpx',
        padding: '22rpx 24rpx',
        gap: '18rpx',
        borderTop: divider ? '1rpx solid ' + HOME_COLOR.line : 'none'
      }}
    >
      <View
        className="flex items-center justify-center"
        style={{ flexShrink: 0, width: '58rpx', height: '58rpx', borderRadius: '16rpx', backgroundColor: soft }}
      >
        <MiniIcon name={icon} size={30} color={color} />
      </View>
      <View className="flex-1" style={{ minWidth: 0 }}>
        <Text style={{ display: 'block', color: HOME_COLOR.text, fontSize: '26rpx', fontWeight: 700 }}>{title}</Text>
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
        <Text style={{ display: 'block', marginTop: '5rpx', color: '#8A93A2', fontSize: '20rpx' }}>{caption}</Text>
      </View>
      {onClick && <MiniIcon name="chevron-right" size={25} color="#6B7687" />}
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
  const [repairVotingTasks, setRepairVotingTasks] = useState<RemoteValue<RepairProjectVotingTask[]>>(initialRemote([]))
  const [repairs, setRepairs] = useState<RemoteValue<RepairWorkOrder[]>>(initialRemote([]))
  const [finance, setFinance] = useState<RemoteValue<OwnerMaintenanceFundSummary | null>>(initialRemote(null))
  const [refreshing, setRefreshing] = useState(false)
  const [focusIndex, setFocusIndex] = useState(0)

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

    const [subjectResult, repairVotingResult, repairResult, financeResult] = await Promise.all([
      settle(async () => {
        const items = await listOwnerSubjects({ size: 100 })
        return items.filter((item) => item.status === 'VOTING')
      }),
      settle(listMyRepairProjectVotingTasks),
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

    if (repairVotingResult.ok) {
      setRepairVotingTasks({ data: repairVotingResult.data, loaded: true, error: null })
    } else {
      setRepairVotingTasks((current) => ({ ...current, error: repairVotingResult.error }))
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
  const pendingRepairs = repairs.data.filter(
    (item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED'
  )
  const pendingRepairCount = pendingRepairs.length
  const emergencyRepairCount = pendingRepairs.filter((item) => item.status.startsWith('EMERGENCY_')).length
  const repairStageCounts = pendingRepairs.reduce<[number, number, number]>((counts, item) => {
    const step = repairStep(item.status)
    const index = step <= 1 ? 0 : step === 2 ? 1 : 2
    counts[index] += 1
    return counts
  }, [0, 0, 0])
  const activeRepairVotingGroups = groupRepairVotingTasks(repairVotingTasks.data)
    .filter(({ task }) => repairVotingStage(task) === 'VOTING')
  const nextVotingSubject = subjects.loaded && !subjects.error ? findNextVotingSubject(subjects.data) : null
  const nextRepairVotingTask = repairVotingTasks.loaded && !repairVotingTasks.error
    ? findNextRepairVotingTask(activeRepairVotingGroups)
    : null
  const votingTaskCount = subjects.data.length + activeRepairVotingGroups.length
  const votingTasksLoaded = subjects.loaded && repairVotingTasks.loaded
  const votingTasksError = Boolean(subjects.error || repairVotingTasks.error)
  const hasDataIssue = Boolean(portfolio.error || subjects.error || repairVotingTasks.error || repairs.error || finance.error)
  const communityName = activeProperty
    ? ownerPropertyCommunity(activeProperty)
    : user?.tenant_name?.trim() || '当前小区'
  const propertyName = activeProperty
    ? ownerPropertyTitle(activeProperty)
    : portfolio.loaded
      ? '未关联房产'
      : '房产信息同步中'

  const financeDetail = currentTenantId == null
    ? '请选择小区后查看'
    : !finance.loaded && !finance.error
      ? '正在同步最近一期公示'
      : finance.error
        ? '公示数据暂不可用'
        : finance.data
          ? `入账 ${formatMoney(finance.data.inflowAmount)} · 支出 ${formatMoney(finance.data.outflowAmount)}`
          : '最近一期暂未公示'
  const financeCaption = finance.data
    ? `${finance.data.period} · ${formatPublishedDate(finance.data.publishedAt)}`
    : finance.error
      ? '点击重新加载正式公示数据'
      : '仅展示正式公示数据'
  const subjectDetail = !votingTasksLoaded && !votingTasksError
    ? '正在同步表决事项'
    : votingTasksError
      ? '部分表决事项暂不可用'
      : votingTaskCount > 0
        ? `${votingTaskCount} 项表决事项正在办理`
        : '当前暂无进行中表决'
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
      setRepairVotingTasks(initialRemote([]))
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

  function openFinanceDisclosure() {
    if (finance.error) {
      void reload()
      return
    }
    if (!finance.data) return

    void Taro.showModal({
      title: `${finance.data.period}专项维修资金`,
      content: [
        `本期入账：${formatMoney(finance.data.inflowAmount)}`,
        `本期支出：${formatMoney(finance.data.outflowAmount)}`,
        `公示日期：${formatPublishedDate(finance.data.publishedAt)}`
      ].join('\n'),
      showCancel: false,
      confirmText: '知道了'
    })
  }

  const focusItems: Array<{ key: string; content: ReactNode }> = []

  if (repairs.loaded && !repairs.error && pendingRepairCount > 0) {
    focusItems.push({
      key: 'repair',
      content: (
        <RepairFocusCard
          pendingCount={pendingRepairCount}
          emergencyCount={emergencyRepairCount}
          stageCounts={repairStageCounts}
          onClick={() => Taro.switchTab({ url: '/pages/owner/repair-list/index' })}
        />
      )
    })
  }

  if (nextRepairVotingTask) {
    focusItems.push({
      key: `repair-voting-${nextRepairVotingTask.task.projectId}`,
      content: (
        <FocusActionCard
          title={nextRepairVotingTask.task.projectName}
          detail={`维修方案表决 · ${fmtDeadline(nextRepairVotingTask.task.voteEndAt)}`}
          icon="vote"
          color="#A9500D"
          soft="#FFF0DF"
          badge="维修方案"
          actionLabel="去表决"
          onClick={() => Taro.navigateTo({ url: `/pages/owner/repair-decision/index?projectId=${nextRepairVotingTask.task.projectId}` })}
        />
      )
    })
  }

  if (nextVotingSubject) {
    const isOwnersAssembly = Boolean(nextVotingSubject.assemblyPackage?.packageId)
    const meta = isOwnersAssembly
      ? { label: '业主大会', color: '#1B4F9C', soft: '#EAF1FB' }
      : TYPE_META[nextVotingSubject.subjectType]
    focusItems.push({
      key: `subject-${nextVotingSubject.subjectId}`,
      content: (
        <FocusActionCard
          title={nextVotingSubject.title}
          detail={isOwnersAssembly ? '正式材料与本人表决办理' : `公开表决 · ${fmtDeadline(nextVotingSubject.voteEndAt)}`}
          icon="vote"
          color={meta.color}
          soft={meta.soft}
          badge={meta.label}
          actionLabel={isOwnersAssembly ? '进入办理' : '去表决'}
          onClick={() => Taro.navigateTo({ url: subjectDetailUrl(nextVotingSubject) })}
        />
      )
    })
  }

  if (authLevel < 2) {
    focusItems.push({
      key: 'authentication',
      content: (
        <FocusActionCard
          title="完成实名认证"
          detail="参与维修方案和业主共同决定前，需要先核验姓名与身份证。"
          icon="shield"
          color="#A45C10"
          soft="#FFF0D7"
          badge={`当前 L${authLevel}`}
          actionLabel="去认证"
          onClick={() => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })}
        />
      )
    })
  }

  if (focusItems.length === 0) {
    const syncing = (!subjects.loaded && !subjects.error)
      || (!repairVotingTasks.loaded && !repairVotingTasks.error)
      || (!repairs.loaded && !repairs.error)
    focusItems.push({
      key: 'empty',
      content: (
        <FocusActionCard
          title={syncing ? '正在同步重点事项' : hasDataIssue ? '重点事项暂不可用' : '当前重点事项已处理'}
          detail={syncing ? '请稍候，正在获取当前房产范围内的事项。' : hasDataIssue ? '可重新加载当前小区的议题与报修状态。' : '暂无待表决议题或需要跟进的报修。'}
          icon={syncing ? 'refresh' : hasDataIssue ? 'alert' : 'check'}
          color={syncing ? HOME_COLOR.primary : hasDataIssue ? '#A45C10' : '#197A5A'}
          soft={syncing ? HOME_COLOR.primarySoft : hasDataIssue ? '#FFF0D7' : '#E8F7F2'}
          actionLabel={hasDataIssue ? '重新加载' : undefined}
          onClick={hasDataIssue ? () => void reload() : undefined}
        />
      )
    })
  }

  useEffect(() => {
    if (focusIndex >= focusItems.length) setFocusIndex(0)
  }, [focusIndex, focusItems.length])

  return (
    <View
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: HOME_COLOR.page }}
    >
      <View
        style={{
          position: 'relative',
          overflow: 'hidden',
          paddingBottom: '78rpx',
          backgroundColor: HOME_COLOR.primary,
          backgroundImage: HOME_HEADER_BACKGROUND,
          boxShadow: 'inset 0 -1rpx 0 rgba(255,255,255,0.12)'
        }}
      >
        <View
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage: HOME_HEADER_LIGHT
          }}
        />
        {/* 右侧低对比度蓝图网格呼应楼宇场景，并避开可能较长的小区名称。 */}
        <View
          style={{
            position: 'absolute',
            top: '18rpx',
            right: '-20rpx',
            width: '320rpx',
            height: '286rpx',
            opacity: 0.13,
            pointerEvents: 'none',
            backgroundImage: HOME_HEADER_GRID,
            backgroundSize: '46rpx 46rpx'
          }}
        />

        <View style={{ position: 'relative', zIndex: 1 }}>
          <MockStatusBar light />
          <View style={{ height: '72rpx' }} />
          <View className="motion-nav-enter" style={{ padding: '8rpx 32rpx 0' }}>
            <View className="flex items-center" style={{ gap: '12rpx', minWidth: 0 }}>
              <Text
                style={{
                  flex: 1,
                  minWidth: 0,
                  color: '#FFFFFF',
                  fontSize: '40rpx',
                  fontWeight: 700,
                  lineHeight: 1.25,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {communityName}
              </Text>
            </View>

            <View className="flex items-center justify-between" style={{ marginTop: '22rpx', gap: '24rpx' }}>
              <View
                className={(currentTenantId != null ? 'motion-press ' : '') + 'flex items-center'}
                onClick={currentTenantId != null ? openCurrentProperty : undefined}
                style={{ flex: 1, minWidth: 0, gap: '8rpx', padding: '8rpx 0' }}
              >
                <MiniIcon name="home" size={25} color="rgba(255,255,255,0.82)" />
                <Text
                  style={{
                    minWidth: 0,
                    color: 'rgba(255,255,255,0.92)',
                    fontSize: '27rpx',
                    fontWeight: 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {propertyName}
                </Text>
                {currentProperties.length > 1 && <MiniIcon name="chevron-down" size={22} color="rgba(255,255,255,0.82)" />}
              </View>

              {canOpenServiceScope && (
                <View
                  className="motion-press flex items-center"
                  onClick={openServiceScope}
                  style={{ flexShrink: 0, gap: '4rpx', padding: '8rpx 0 8rpx 14rpx' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: '25rpx', fontWeight: 600 }}>
                    {canSwitchCommunity ? '切换小区' : currentProperties.length > 1 ? '切换房产' : '查看房产'}
                  </Text>
                  <MiniIcon name="chevron-right" size={23} color="#FFFFFF" />
                </View>
              )}
            </View>
          </View>
        </View>
      </View>

      <View style={{ padding: '0 32rpx 260rpx' }}>
        <View
          className="motion-stagger motion-stagger-1 bg-white flex"
          style={{
            position: 'relative',
            zIndex: 2,
            marginTop: '-54rpx',
            border: '1rpx solid ' + HOME_COLOR.line,
            borderRadius: '16rpx',
            boxShadow: '0 12rpx 30rpx rgba(24, 50, 84, 0.1)',
            overflow: 'hidden'
          }}
        >
          <ServiceMetric
            value={votingTasksLoaded && !votingTasksError ? String(votingTaskCount) : '--'}
            label="待表决"
            icon="vote"
            color={HOME_COLOR.primary}
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
          />
          <ServiceMetric
            value={repairs.loaded && !repairs.error ? String(pendingRepairCount) : '--'}
            label="跟进中报修"
            icon="wrench"
            color="#13876C"
            divider
            onClick={() => Taro.switchTab({ url: '/pages/owner/repair-list/index' })}
          />
          <ServiceMetric
            value={`L${authLevel}`}
            label="当前认证"
            icon="shield"
            color="#D57A08"
            divider
            onClick={authLevel < 3 ? () => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' }) : undefined}
          />
        </View>

        {hasDataIssue && (
          <View
            onClick={refreshing ? undefined : () => void reload()}
            className={(refreshing ? '' : 'motion-press ') + 'flex items-center'}
            style={{
              marginTop: '22rpx',
              padding: '16rpx 18rpx',
              border: '1rpx solid #ECD7AE',
              borderRadius: '12rpx',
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

        <View style={{ marginTop: hasDataIssue ? '34rpx' : '40rpx', marginBottom: '16rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>当前重点</Text>
        </View>
        <Swiper
          className="motion-stagger motion-stagger-2"
          current={focusIndex}
          nextMargin={focusItems.length > 1 ? '112rpx' : '0rpx'}
          onChange={(event) => setFocusIndex(event.detail.current)}
          style={{ height: '304rpx', overflow: 'visible' }}
        >
          {focusItems.map((item, index) => (
            <SwiperItem key={item.key}>
              <View style={{ height: '292rpx', paddingRight: index < focusItems.length - 1 ? '16rpx' : 0 }}>
                {item.content}
              </View>
            </SwiperItem>
          ))}
        </Swiper>

        {focusItems.length > 1 && (
          <View className="flex items-center justify-center" style={{ height: '34rpx', gap: '12rpx' }}>
            {focusItems.map((item, index) => (
              <View
                key={item.key}
                style={{
                  width: '18rpx',
                  height: '12rpx',
                  borderRadius: '999rpx',
                  backgroundColor: index === focusIndex ? HOME_COLOR.primary : '#CFD6E1',
                  transform: index === focusIndex ? 'scaleX(1)' : 'scaleX(0.67)',
                  transformOrigin: 'center',
                  transition: 'transform 160ms cubic-bezier(0.23,1,0.32,1), background-color 140ms ease'
                }}
              />
            ))}
          </View>
        )}

        <View style={{ marginTop: focusItems.length > 1 ? '26rpx' : '36rpx', marginBottom: '16rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>社区公开</Text>
          <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '22rpx' }}>
            仅展示当前小区正式公开的信息
          </Text>
        </View>

        <View
          className="motion-stagger motion-stagger-3 bg-white"
          style={{
            border: '1rpx solid ' + HOME_COLOR.line,
            borderRadius: '16rpx',
            boxShadow: '0 8rpx 24rpx rgba(28, 52, 84, 0.055)',
            overflow: 'hidden'
          }}
        >
          <CommunityDisclosureRow
            title="专项维修资金"
            detail={financeDetail}
            caption={financeCaption}
            icon="wallet"
            color={HOME_COLOR.primary}
            soft={HOME_COLOR.primarySoft}
            onClick={finance.data || finance.error ? openFinanceDisclosure : undefined}
          />
          <CommunityDisclosureRow
            title="议事与表决"
            detail={subjectDetail}
            caption="查看公开议题、维修方案表决与办理结果"
            icon="vote"
            color="#13876C"
            soft="#E8F7F2"
            divider
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
          />
        </View>
      </View>
    </View>
  )
}

/**
 * 未授权用户可先浏览小程序首页，但不加载任何本人事务或房产数据。
 * 身份资料、报修记录与表决资格始终等用户在“我的”完成微信手机号授权后再由后端下发。
 */
function GuestOwnerHome() {
  const manualPhoneAuthorization = env.PHONE_AUTH_MODE === 'manual-dev'

  return (
    <View
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: HOME_COLOR.page }}
    >
      <OwnerTabPageHeader title="社区首页" description="先浏览社区服务，按需登录本人信息" />

      <View style={{ padding: '28rpx 32rpx 260rpx' }}>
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
                {manualPhoneAuthorization
                  ? '输入测试手机号后，系统会建立基础账户，再按已登记资料匹配您的房产、报修和议事服务。'
                  : '授权微信手机号后，系统会建立基础账户，再按已登记资料匹配您的房产、报修和议事服务。'}
              </Text>
            </View>
          </View>
          <View
            onClick={() => Taro.switchTab({ url: '/pages/owner/profile/index' })}
            className="motion-press flex items-center justify-center"
            style={{ height: '88rpx', marginTop: '28rpx', borderRadius: '14rpx', backgroundColor: HOME_COLOR.primary, gap: '8rpx' }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: '28rpx', fontWeight: 700 }}>到“我的”登录</Text>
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
    </View>
  )
}

export default function OwnerHome() {
  useOwnerTabSelection(OWNER_TAB_INDEX.home)
  const user = useStore((state) => state.user)
  return user ? <AuthenticatedOwnerHome /> : <GuestOwnerHome />
}
