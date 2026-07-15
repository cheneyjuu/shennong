// 关联业务：业主按当前小区查看真实议题与报修状态，并通过后端校验安全切换名下多个小区。
import { Image, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
// 通用小区场景仅作首页氛围图，不作为当前小区的实景或房产凭证。
import communityCourtyard from '@/assets/onboarding/community-courtyard-launch.jpg'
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

interface MetricActionProps {
  label: string
  value: string
  hint: string
  icon: MiniIconName
  color: string
  soft: string
  divided?: boolean
  onClick: () => void
}

interface FinanceMetricProps {
  label: string
  value: string
  hint: string
  icon: MiniIconName
  color: string
  soft: string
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
  return subject.subjectType === 'ELECTION'
    ? `/pages/owner/election/index?id=${subject.subjectId}`
    : `/pages/owner/voting-detail/index?id=${subject.subjectId}`
}

function metricValue<T>(state: RemoteValue<T>, count: number): string {
  return state.loaded && !state.error ? String(count) : '--'
}

function metricHint<T>(state: RemoteValue<T>, readyText: string): string {
  if (state.error) return '加载失败，点此重试'
  if (!state.loaded) return '正在同步'
  return readyText
}

function formatMoney(amount: number | string | undefined): string {
  const value = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(value)) return '--'
  if (Math.abs(value) >= 10000) return '¥' + (value / 10000).toFixed(2) + '万'
  return '¥' + value.toFixed(2)
}

function MetricAction({ label, value, hint, icon, color, soft, divided, onClick }: MetricActionProps) {
  return (
    <View
      className="motion-press flex-1"
      onClick={onClick}
      style={{
        minWidth: 0,
        minHeight: '182rpx',
        padding: '24rpx 22rpx',
        borderLeft: divided ? `1rpx solid ${HOME_COLOR.line}` : 'none'
      }}
    >
      <View className="flex items-center justify-between">
        <View
          className="flex items-center justify-center"
          style={{ width: '48rpx', height: '48rpx', borderRadius: '12rpx', backgroundColor: soft }}
        >
          <MiniIcon name={icon} size={26} color={color} />
        </View>
        <MiniIcon name="chevron-right" size={24} color="#6B7687" stroke={2.3} />
      </View>
      <Text style={{ display: 'block', marginTop: '14rpx', color: HOME_COLOR.text, fontSize: '38rpx', fontWeight: 700 }}>
        {value}
      </Text>
      <Text style={{ display: 'block', marginTop: '2rpx', color: '#344054', fontSize: '25rpx', fontWeight: 600 }}>
        {label}
      </Text>
      <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>
        {hint}
      </Text>
    </View>
  )
}

function FinanceMetric({ label, value, hint, icon, color, soft, onClick }: FinanceMetricProps) {
  const interactive = onClick != null

  return (
    <View
      onClick={onClick}
      className={(interactive ? 'motion-press ' : '') + 'flex-1 bg-white'}
      style={{
        minWidth: 0,
        minHeight: '174rpx',
        padding: '22rpx',
        border: '1rpx solid ' + HOME_COLOR.line,
        borderRadius: '16rpx'
      }}
    >
      <View className="flex items-center justify-between">
        <View
          className="flex items-center justify-center"
          style={{ width: '48rpx', height: '48rpx', borderRadius: '12rpx', backgroundColor: soft }}
        >
          <MiniIcon name={icon} size={26} color={color} />
        </View>
        {interactive && <MiniIcon name="refresh" size={24} color={color} />}
      </View>
      <Text
        style={{
          display: 'block',
          marginTop: '16rpx',
          color: HOME_COLOR.text,
          fontSize: '31rpx',
          fontWeight: 700,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
      >
        {value}
      </Text>
      <Text style={{ display: 'block', marginTop: '4rpx', color: '#344054', fontSize: '25rpx', fontWeight: 600 }}>
        {label}
      </Text>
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
        {hint}
      </Text>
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
  const authLevel = user?.auth_level ?? 1
  const pendingRepairCount = repairs.data.filter(
    (item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED'
  ).length
  const metricsReady = subjects.loaded && !subjects.error && repairs.loaded && !repairs.error
  const prioritySummary = metricsReady
    ? `${subjects.data.length + pendingRepairCount} 项事项待处理`
    : refreshing
      ? '正在同步当前服务范围'
      : '部分事务数据暂不可用'
  const communityName = activeProperty
    ? ownerPropertyCommunity(activeProperty)
    : user?.tenant_name?.trim() || (portfolio.error ? '小区信息加载失败' : '未关联小区')
  const propertyName = activeProperty
    ? ownerPropertyTitle(activeProperty)
    : portfolio.loaded
      ? '未关联房产'
      : '正在同步房产'
  const financeHint = currentTenantId == null
    ? '请选择小区后查看'
    : finance.error
      ? '加载失败，点击重试'
      : !finance.loaded
        ? '正在同步已公示数据'
        : finance.data
          ? '已公示 ' + finance.data.period
          : '暂无已公示数据'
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

  function retryOrOpenVoting() {
    if (subjects.error) {
      void reload()
      return
    }
    Taro.switchTab({ url: '/pages/owner/voting-list/index' })
  }

  function retryOrOpenRepairs() {
    if (repairs.error) {
      void reload()
      return
    }
    Taro.switchTab({ url: '/pages/owner/repair-list/index' })
  }

  function openCurrentProperty() {
    if (currentTenantId == null) return
    void Taro.navigateTo({
      url: '/pages/owner/property-list/index?tenantId=' + currentTenantId
    })
  }

  function retryFinance() {
    if (finance.error) {
      void reload()
    }
  }

  return (
    <ScrollView
      scrollY
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: HOME_COLOR.page, paddingBottom: '180rpx' }}
    >
      <View style={{ backgroundColor: '#EEF3FC' }}>
        <MockStatusBar />
        <View
          className="motion-nav-enter flex items-center"
          style={{ height: '88rpx', padding: '0 32rpx', paddingRight: capsuleRightInset }}
        >
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>我的社区</Text>
        </View>

        <View
          className="motion-stagger motion-stagger-1"
          style={{ position: 'relative', height: '214rpx', padding: '0 32rpx', overflow: 'hidden' }}
        >
          <Image
            src={communityCourtyard}
            mode="aspectFill"
            style={{
              position: 'absolute',
              right: '-8rpx',
              bottom: '-18rpx',
              width: '282rpx',
              height: '244rpx',
              opacity: 0.9
            }}
          />
          <View
            style={{
              position: 'absolute',
              right: '-8rpx',
              bottom: '-18rpx',
              width: '282rpx',
              height: '244rpx',
              backgroundColor: 'rgba(238, 243, 252, 0.42)'
            }}
          />

          <View style={{ position: 'relative', zIndex: 1, width: '52%', paddingTop: '26rpx' }}>
            <Text style={{ display: 'block', color: HOME_COLOR.primary, fontSize: '23rpx', fontWeight: 700 }}>
              社区服务
            </Text>
            <Text style={{ display: 'block', marginTop: '10rpx', color: HOME_COLOR.text, fontSize: '40rpx', fontWeight: 700, lineHeight: '54rpx' }}>
              把家的事，{'\n'}放在心上
            </Text>
          </View>
        </View>
      </View>

      <View style={{ padding: '20rpx 32rpx 0' }}>
        <View
          className="motion-stagger motion-stagger-1 bg-white flex items-center"
          style={{
            minHeight: '92rpx',
            padding: '14rpx 16rpx',
            border: '1rpx solid ' + HOME_COLOR.line,
            borderRadius: '16rpx',
            gap: '12rpx'
          }}
        >
          <View
            onClick={canSwitchCommunity ? selectCommunity : undefined}
            className={canSwitchCommunity ? 'motion-press flex items-center' : 'flex items-center'}
            style={{ flex: 1, minWidth: 0, padding: '6rpx 0', gap: '10rpx' }}
          >
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '44rpx', height: '44rpx', borderRadius: '10rpx', backgroundColor: HOME_COLOR.primarySoft }}
            >
              <MiniIcon name="building" size={25} color={HOME_COLOR.primary} />
            </View>
            <Text
              style={{
                flex: 1,
                minWidth: 0,
                color: HOME_COLOR.text,
                fontSize: '25rpx',
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {communityName}
            </Text>
            {canSwitchCommunity && <MiniIcon name="chevron-down" size={22} color={HOME_COLOR.primary} stroke={2.6} />}
          </View>
          <View style={{ flexShrink: 0, width: '1rpx', height: '32rpx', backgroundColor: HOME_COLOR.line }} />
          <View
            onClick={currentTenantId == null ? undefined : openCurrentProperty}
            className={currentTenantId == null ? 'flex items-center' : 'motion-press flex items-center'}
            style={{ flex: 1, minWidth: 0, padding: '6rpx 0', gap: '10rpx' }}
          >
            <View
              className="flex items-center justify-center"
              style={{ flexShrink: 0, width: '44rpx', height: '44rpx', borderRadius: '10rpx', backgroundColor: '#EEF4F4' }}
            >
              <MiniIcon name="home" size={25} color="#2D6174" />
            </View>
            <Text
              style={{
                flex: 1,
                minWidth: 0,
                color: HOME_COLOR.text,
                fontSize: '24rpx',
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {propertyName}
            </Text>
            {currentTenantId != null && <MiniIcon name="chevron-right" size={22} color="#6B7687" stroke={2.4} />}
          </View>
        </View>

        <View className="flex items-end justify-between" style={{ marginTop: '32rpx', marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>专项维修资金</Text>
            <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>
              最近一期已公示收支
            </Text>
          </View>
          {finance.data?.publishedAt && (
            <Text style={{ fontSize: '22rpx', color: HOME_COLOR.secondaryText }}>已公示</Text>
          )}
        </View>
        <View className="motion-stagger motion-stagger-2 flex" style={{ gap: '16rpx' }}>
          <FinanceMetric
            label="本期入账"
            value={finance.data ? formatMoney(finance.data.inflowAmount) : '--'}
            hint={financeHint}
            icon="trend"
            color="#197A5A"
            soft="#EAF7F1"
            onClick={finance.error ? retryFinance : undefined}
          />
          <FinanceMetric
            label="本期支出"
            value={finance.data ? formatMoney(finance.data.outflowAmount) : '--'}
            hint={financeHint}
            icon="wallet"
            color="#B45220"
            soft="#FFF1E9"
            onClick={finance.error ? retryFinance : undefined}
          />
        </View>

        <View style={{ marginTop: '32rpx', marginBottom: '16rpx' }}>
          <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>优先处理</Text>
          <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>
            {prioritySummary}
          </Text>
        </View>
        <View
          className="motion-stagger motion-stagger-3 flex bg-white"
          style={{ borderRadius: '16rpx', border: `1rpx solid ${HOME_COLOR.line}`, overflow: 'hidden' }}
        >
          <MetricAction
            label="进行中议题"
            value={metricValue(subjects, subjects.data.length)}
            hint={metricHint(subjects, '查看公开表决')}
            icon="vote"
            color={HOME_COLOR.primary}
            soft={HOME_COLOR.primarySoft}
            onClick={retryOrOpenVoting}
          />
          <MetricAction
            label="跟进中报修"
            value={metricValue(repairs, pendingRepairCount)}
            hint={metricHint(repairs, '查看处理进度')}
            icon="wrench"
            color="#B75C12"
            soft="#FFF0DF"
            divided
            onClick={retryOrOpenRepairs}
          />
        </View>

        {authLevel < 3 && (
          <View
            onClick={() => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })}
            className="motion-card motion-stagger motion-stagger-2"
            style={{
              marginTop: '22rpx',
              padding: '22rpx',
              border: '1rpx solid #E9D5AE',
              borderLeft: '6rpx solid #C66C18',
              borderRadius: '16rpx',
              backgroundColor: '#FFF8E9'
            }}
          >
            <View className="flex items-center" style={{ gap: '14rpx' }}>
              <View
                className="flex items-center justify-center"
                style={{ flexShrink: 0, width: '54rpx', height: '54rpx', borderRadius: '12rpx', backgroundColor: '#FBE8C7' }}
              >
                <MiniIcon name="shield" size={29} color="#B75C12" />
              </View>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 700, color: '#70400F' }}>
                  完成高级实名认证
                </Text>
                <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '24rpx', color: '#76552D', lineHeight: 1.45 }}>
                  重大决议投票需通过刷脸核验
                </Text>
              </View>
              <View className="flex items-center" style={{ flexShrink: 0, gap: '2rpx' }}>
                <Text style={{ fontSize: '24rpx', color: '#9A4D0C', fontWeight: 600 }}>去认证</Text>
                <MiniIcon name="chevron-right" size={23} color="#9A4D0C" stroke={2.5} />
              </View>
            </View>
          </View>
        )}

        <View className="flex items-end justify-between" style={{ marginTop: '34rpx', marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: HOME_COLOR.text, fontSize: '32rpx', fontWeight: 700 }}>社区议事</Text>
            <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>
              当前小区正在进行的公开表决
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
            onClick={() => void reload()}
            className="motion-press bg-white flex items-center justify-between"
            style={{ padding: '28rpx 24rpx', border: `1rpx solid ${HOME_COLOR.line}`, borderRadius: '16rpx' }}
          >
            <View>
              <Text style={{ display: 'block', color: '#344054', fontSize: '26rpx', fontWeight: 600 }}>议题加载失败</Text>
              <Text style={{ display: 'block', marginTop: '4rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>点此重新加载</Text>
            </View>
            <MiniIcon name="refresh" size={28} color={HOME_COLOR.primary} />
          </View>
        ) : !subjects.loaded ? (
          <View className="bg-white" style={{ padding: '40rpx 0', border: `1rpx solid ${HOME_COLOR.line}`, borderRadius: '16rpx' }}>
            <Text style={{ display: 'block', color: HOME_COLOR.secondaryText, fontSize: '24rpx', textAlign: 'center' }}>正在加载议题</Text>
          </View>
        ) : subjects.data.length === 0 ? (
          <View
            className="bg-white flex flex-col items-center"
            style={{ padding: '42rpx 0', border: `1rpx solid ${HOME_COLOR.line}`, borderRadius: '16rpx' }}
          >
            <MiniIcon name="vote" size={40} color="#738890" />
            <Text style={{ marginTop: '12rpx', color: HOME_COLOR.secondaryText, fontSize: '24rpx' }}>当前小区暂无进行中的议题</Text>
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
                  style={{ padding: '24rpx', borderTop: index > 0 ? `1rpx solid ${HOME_COLOR.line}` : 'none' }}
                >
                  <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <View style={{ display: 'inline-flex', padding: '4rpx 12rpx', borderRadius: '8rpx', backgroundColor: meta.soft }}>
                        <Text style={{ fontSize: '24rpx', color: meta.color, fontWeight: 700 }}>{meta.label}</Text>
                      </View>
                      <Text
                        style={{ display: 'block', marginTop: '12rpx', color: HOME_COLOR.text, fontSize: '28rpx', fontWeight: 600, lineHeight: 1.45 }}
                      >
                        {subject.title}
                      </Text>
                    </View>
                    <MiniIcon name="chevron-right" size={26} color="#6B7687" stroke={2.2} />
                  </View>
                  <View className="flex items-center" style={{ gap: '6rpx', marginTop: '16rpx' }}>
                    <MiniIcon name="clock" size={23} color="#A9500D" stroke={2} />
                    <Text style={{ fontSize: '24rpx', color: '#8A430A' }}>{fmtDeadline(subject.voteEndAt)}</Text>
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
      style={{ backgroundColor: HOME_COLOR.page, paddingBottom: '180rpx' }}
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
