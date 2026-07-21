// 关联业务：业主在议事大厅查看公示、投票与结算状态，按法定程序清晰区分每个议题可执行的动作。
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, usePageScroll, usePullDownRefresh } from '@tarojs/taro'
import { useRef, useState } from 'react'
import { listOwnerSubjects, type OwnerSubject, type SubjectStatus } from '@/lib/owner-voting'
import { listMyRepairProjectVotingTasks, type RepairProjectVotingTask } from '@/lib/repair'
import {
  groupRepairVotingTasks,
  repairVotingPropertyLabel,
  repairVotingStage,
  type OwnerVotingStage,
  type RepairVotingTaskGroup
} from '@/lib/owner-voting-center'
import { getSubjectProgress, type SubjectProgress } from '@/lib/voting-progress'
import MiniIcon from '@/components/common/MiniIcon'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'
import OwnerEmptyState from '@/components/common/OwnerEmptyState'
import OwnerTabPageHeader from '@/components/common/OwnerTabPageHeader'
import OwnerSegmentedControl from '@/components/common/OwnerSegmentedControl'
import OwnerStickyFilter from '@/components/common/OwnerStickyFilter'
import OwnerInlineNotice from '@/components/common/OwnerInlineNotice'
import { getServiceHeaderBackdropScrollThreshold } from '@/components/common/MockStatusBar'
import { OWNER_TAB_INDEX, useOwnerTabSelection } from '@/lib/owner-tab'
import useStore from '@/lib/store'

/* ─── Tab 与议题类型 token（对齐设计稿） ─── */
const TABS: { key: SubjectStatus; label: string }[] = [
  { key: 'PUBLISHED', label: '公示中' },
  { key: 'VOTING', label: '投票中' },
  { key: 'CLOSED', label: '已截止' },
  { key: 'SETTLED', label: '已结算' }
]

const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#B83A3A', soft: '#FBEAEA' },
  ELECTION: { label: '业委会选举', color: '#0B7480', soft: '#E2F4F5' }
} as const

const STATUS_EMPTY_LABEL: Record<SubjectStatus, string> = {
  PUBLISHED: '公示中',
  VOTING: '投票中',
  CLOSED: '已截止',
  SETTLED: '已结算',
  DRAFT: '草稿',
  PENDING_COMMITTEE: '居委会初审中',
  PENDING_STREET: '街道办终审中',
  CANCELLED: '已撤回'
}

function fmtDeadline(iso: string | null): string {
  if (!iso) return '未设置'
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return '已截止'
  const d = Math.floor(ms / 86400000)
  if (d >= 1) return `剩 ${d} 天`
  const h = Math.floor(ms / 3600000)
  return h >= 1 ? `剩 ${h} 小时` : '不到 1 小时'
}

function formatMonthDayTime(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 公示与投票使用各自阶段的时间字段，避免把投票截止误写成公示截止。 */
function subjectTimelineLabel(subject: OwnerSubject): string {
  // 业主大会的正式时间和材料必须以披露接口返回的已发布快照为准，列表不复用旧表决包字段。
  if (subject.assemblyPackage?.packageId) {
    if (subject.status === 'PUBLISHED') return '查看已发布公示材料'
    if (subject.status === 'VOTING') return '办理本次业主大会表决'
    if (subject.status === 'SETTLED') return '查看结果办理状态'
    return '查看业主大会材料'
  }
  if (subject.status === 'VOTING') {
    return fmtDeadline(subject.voteEndAt)
  }
  if (subject.status === 'PUBLISHED') {
    const voteStart = formatMonthDayTime(subject.voteStartAt)
    return voteStart ? `${voteStart} 开始投票` : '公示中'
  }
  const voteEnd = formatMonthDayTime(subject.voteEndAt)
  return voteEnd ? `截止 ${voteEnd}` : '截止时间待确定'
}

function scopeLabel(subject: OwnerSubject): string {
  if (subject.scope === 'BUILDING') return '楼栋共同事项'
  if (subject.scope === 'UNIT') return '单元共同事项'
  return '小区共同事项'
}

function subjectDetailUrl(subject: OwnerSubject): string {
  if (subject.assemblyPackage?.packageId) {
    return `/pages/owner/assembly-disclosure/index?packageId=${subject.assemblyPackage.packageId}`
  }
  return subject.subjectType === 'ELECTION'
    ? `/pages/owner/election/index?id=${subject.subjectId}`
    : `/pages/owner/voting-detail/index?id=${subject.subjectId}`
}

function progressActionLabel(subject: OwnerSubject): string {
  if (subject.assemblyPackage?.packageId) return subject.status === 'VOTING' ? '进入大会表决' : '查看大会材料'
  if (subject.voted) return '已完成表决'
  if (subject.status === 'VOTING') return '查看并表决'
  if (subject.status === 'PUBLISHED') return '查看公示'
  return '查看结果'
}

function repairTimelineLabel(task: RepairProjectVotingTask, stage: OwnerVotingStage): string {
  if (task.status === 'VOIDED') return '已终止'
  if (stage === 'VOTING') return fmtDeadline(task.voteEndAt)
  if (stage === 'PUBLISHED') {
    const voteStart = formatMonthDayTime(task.voteStartAt)
    return voteStart ? `${voteStart} 开始表决` : '开始时间待确定'
  }
  if (stage === 'SETTLED') return task.result === 'PASSED' ? '表决通过' : '表决未通过'
  const voteEnd = formatMonthDayTime(task.voteEndAt)
  return voteEnd ? `已于 ${voteEnd} 截止` : '已截止'
}

function repairActionLabel(stage: OwnerVotingStage): string {
  if (stage === 'VOTING') return '查看并表决'
  if (stage === 'PUBLISHED') return '查看方案'
  if (stage === 'SETTLED') return '查看结果'
  return '查看办理记录'
}

function RepairVotingCard({ group, stage }: { group: RepairVotingTaskGroup; stage: OwnerVotingStage }) {
  const { task } = group
  const detailUrl = `/pages/owner/repair-decision/index?projectId=${task.projectId}`
  const actionLabel = repairActionLabel(stage)
  return (
    <View
      onClick={() => Taro.navigateTo({ url: detailUrl })}
      className="motion-card bg-white"
      style={{
        padding: '25rpx 24rpx',
        borderRadius: '16rpx',
        border: '1rpx solid #E1E7EF',
        borderLeft: '5rpx solid #B75C12',
        boxShadow: '0 14rpx 34rpx -28rpx rgba(24,50,84,0.5)'
      }}
    >
      <View className="flex items-center" style={{ minWidth: 0, gap: '10rpx' }}>
        <Text style={{ display: 'inline-block', padding: '5rpx 11rpx', borderRadius: '8rpx', backgroundColor: '#FFF0DF', fontSize: '20rpx', color: '#A9500D', fontWeight: 700, lineHeight: 1.2 }}>
          维修方案
        </Text>
        <Text style={{ color: '#748094', fontSize: '21rpx' }}>{repairVotingPropertyLabel(group)}</Text>
      </View>
      <Text style={{ display: 'block', marginTop: '14rpx', color: '#172238', fontSize: '29rpx', fontWeight: 700, lineHeight: 1.45 }}>
        {task.projectName}
      </Text>
      <View className="flex items-center" style={{ marginTop: '15rpx', gap: '7rpx' }}>
        <MiniIcon name="clock" size={20} color={stage === 'VOTING' ? '#A9500D' : '#748094'} />
        <Text style={{ color: stage === 'VOTING' ? '#8A430A' : '#647184', fontSize: '22rpx' }}>
          {repairTimelineLabel(task, stage)}
        </Text>
      </View>
      <View className="flex items-center justify-between" style={{ marginTop: '18rpx', paddingTop: '16rpx', borderTop: '1rpx solid #E7EBF1', gap: '12rpx' }}>
        <Text className="flex-1" style={{ minWidth: 0, color: '#748094', fontSize: '20rpx' }}>{task.projectNo}</Text>
        <View ariaRole="button" ariaLabel={actionLabel} className="motion-press flex items-center" style={{ minHeight: '54rpx', padding: '0 13rpx 0 16rpx', borderRadius: '10rpx', backgroundColor: '#FFF0DF', gap: '4rpx' }}>
          <Text style={{ color: '#A9500D', fontSize: '22rpx', fontWeight: 700 }}>{actionLabel}</Text>
          <MiniIcon name="chevron-right" size={21} color="#A9500D" stroke={2.3} />
        </View>
      </View>
    </View>
  )
}

function ratioPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 100)))
}

function DualProgress({ progress }: { progress: SubjectProgress }) {
  const ownerPercent = ratioPercent(progress.participatingOwnerRatio)
  const areaPercent = ratioPercent(progress.participatingAreaRatio)
  return (
    <View style={{ marginTop: '20rpx', padding: '16rpx 18rpx', borderRadius: '12rpx', backgroundColor: '#F6F8FB' }}>
      <View className="flex items-center justify-between">
        <Text style={{ color: '#45546A', fontSize: '21rpx', fontWeight: 600 }}>参与进度</Text>
        <Text style={{ color: '#758195', fontSize: '20rpx' }}>人数与面积分别统计</Text>
      </View>
      <View className="flex" style={{ marginTop: '13rpx', gap: '22rpx' }}>
        {[
          { label: '人数', value: ownerPercent },
          { label: '面积', value: areaPercent }
        ].map((item) => (
          <View key={item.label} className="flex-1" style={{ minWidth: 0 }}>
            <View className="flex items-center justify-between">
              <Text style={{ color: '#647184', fontSize: '20rpx' }}>{item.label}</Text>
              <Text style={{ color: '#1B4F9C', fontSize: '21rpx', fontWeight: 700 }}>{item.value}%</Text>
            </View>
            <View style={{ height: '8rpx', marginTop: '7rpx', borderRadius: '4rpx', backgroundColor: '#DDE4ED', overflow: 'hidden' }}>
              <View
                className="motion-progress-fill"
                style={{ width: `${item.value}%`, height: '100%', borderRadius: '4rpx', backgroundColor: '#1B4F9C' }}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

/** 议事列表只呈现后端议题与双过半进度，不用类型模板替代真实议题摘要或进度。 */
export default function VotingList() {
  useOwnerTabSelection(OWNER_TAB_INDEX.voting)
  const tenantName = useStore((state) => state.user?.tenant_name?.trim() || null)
  const [tab, setTab] = useState<SubjectStatus>('VOTING')
  const [allSubjects, setAllSubjects] = useState<OwnerSubject[]>([])
  const [repairVotingTasks, setRepairVotingTasks] = useState<RepairProjectVotingTask[]>([])
  const [progressById, setProgressById] = useState<Record<number, SubjectProgress>>({})
  const [progressErrorIds, setProgressErrorIds] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dataNotice, setDataNotice] = useState<string | null>(null)
  const [filterStuck, setFilterStuck] = useState(false)
  const hasLoadedRef = useRef(false)
  const filterBackdropThreshold = useRef(getServiceHeaderBackdropScrollThreshold()).current

  async function reload() {
    const firstLoad = !hasLoadedRef.current
    if (firstLoad) setLoading(true)
    else setRefreshing(true)
    try {
      // 投票是业主的统一任务中心：普通议题和维修方案保留各自可审计的后端事实，在读侧合并展示。
      const [subjectResult, repairResult] = await Promise.allSettled([
        listOwnerSubjects({ size: 50 }),
        listMyRepairProjectVotingTasks()
      ])
      const list = subjectResult.status === 'fulfilled' ? subjectResult.value : []
      if (subjectResult.status === 'fulfilled') setAllSubjects(list)
      if (repairResult.status === 'fulfilled') setRepairVotingTasks(repairResult.value)
      const progressSubjects = list.filter((subject) => (
        !subject.assemblyPackage && (
          subject.status === 'VOTING' || subject.status === 'SETTLED' || subject.status === 'CLOSED'
        )
      ))
      const progressResults = await Promise.allSettled(
        progressSubjects.map((subject) => getSubjectProgress(subject.subjectId))
      )
      const next: Record<number, SubjectProgress> = {}
      const failedProgressIds = new Set<number>()
      progressResults.forEach((result, index) => {
        const subjectId = progressSubjects[index].subjectId
        if (result.status === 'fulfilled') next[subjectId] = result.value
        else failedProgressIds.add(subjectId)
      })
      const visibleSubjectIds = new Set(list.map((subject) => subject.subjectId))
      setProgressById((current) => {
        const retained = Object.fromEntries(
          Object.entries(current).filter(([subjectId]) => visibleSubjectIds.has(Number(subjectId)))
        ) as Record<number, SubjectProgress>
        return { ...retained, ...next }
      })
      setProgressErrorIds(failedProgressIds)
      const bothFailed = subjectResult.status === 'rejected' && repairResult.status === 'rejected'
      setLoadError(bothFailed
        ? (subjectResult.reason instanceof Error ? subjectResult.reason.message : '表决任务加载失败')
        : null)
      const partialFailure = subjectResult.status === 'rejected' || repairResult.status === 'rejected'
      setDataNotice(partialFailure
        ? '部分表决任务暂未更新，当前已加载的议题和维修方案仍可正常办理。'
        : failedProgressIds.size > 0
          ? '部分议题的参与进度暂未更新，议题阶段和本人表决状态仍可正常查看。'
          : null)
    } catch (e) {
      const message = e instanceof Error ? e.message : '议题加载失败'
      setLoadError(message)
      setDataNotice(allSubjects.length > 0 ? '议题列表暂未更新，当前展示上次成功加载的内容。' : null)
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

  const repairTaskGroups = groupRepairVotingTasks(repairVotingTasks)
  const filtered = allSubjects.filter((s) => s.status === tab)
  const filteredRepairTasks = repairTaskGroups.filter((group) => repairVotingStage(group.task) === tab)
  const visibleCount = filtered.length + filteredRepairTasks.length
  const tabOptions = TABS.map((item) => ({
    ...item,
    count: allSubjects.filter((subject) => subject.status === item.key).length
      + repairTaskGroups.filter((group) => repairVotingStage(group.task) === item.key).length
  }))
  const alternateTab = tabOptions.find((item) => item.key !== tab && item.count > 0)

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerTabPageHeader
        title="投票与公示"
        eyebrow={tenantName || '当前小区'}
        tone="service"
      />
      <OwnerStickyFilter stuck={filterStuck}>
        <OwnerSegmentedControl value={tab} options={tabOptions} tone="floating" onChange={setTab} />
      </OwnerStickyFilter>

      <View className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '14rpx 32rpx 200rpx' }}>
          {refreshing && (allSubjects.length > 0 || repairTaskGroups.length > 0) && (
            <View className="motion-skeleton" style={{ height: '4rpx', marginBottom: '12rpx', borderRadius: '999rpx', backgroundColor: '#B9CBE3' }} />
          )}
          {dataNotice && !loading && (
            <OwnerInlineNotice message={dataNotice} onRetry={() => { void reload() }} />
          )}
          {loading ? (
            <CardListSkeleton count={3} cardHeight="254rpx" />
          ) : loadError && allSubjects.length === 0 && repairTaskGroups.length === 0 ? (
            <OwnerEmptyState
              icon="alert"
              title="议题暂时无法加载"
              description="请检查网络后重试。已公开议题与表决结果不会因本次加载失败而改变。"
              iconColor="#A45C10"
              iconBackground="#FFF0D7"
              actionLabel="重新加载"
              onAction={() => void reload()}
              variant="error"
            />
          ) : visibleCount === 0 ? (
            <OwnerEmptyState
              icon="vote"
              title={`暂无${STATUS_EMPTY_LABEL[tab]}的议题`}
              description={alternateTab
                ? '其他阶段仍有公开议题，可切换查看完整进展与依法公开的结果。'
                : `当前小区尚无${STATUS_EMPTY_LABEL[tab]}议题，发布后会在对应阶段展示。`}
              iconColor="#1B4F9C"
              iconBackground="#EAF1FB"
              actionLabel={alternateTab ? `查看${alternateTab.label} ${alternateTab.count} 项` : undefined}
              onAction={alternateTab ? () => setTab(alternateTab.key) : undefined}
            />
          ) : (
            <View className="flex flex-col" style={{ gap: '18rpx' }}>
              {filteredRepairTasks.map((group) => (
                <RepairVotingCard key={`repair-${group.task.projectId}`} group={group} stage={repairVotingStage(group.task)} />
              ))}
              {filtered.map((s) => {
                const meta = s.assemblyPackage
                  ? { label: '业主大会', color: '#1B4F9C', soft: '#EAF1FB' }
                  : TYPE_META[s.subjectType]
                const progress = progressById[s.subjectId]
                const showPersonalVotingState = !s.assemblyPackage && s.voted
                return (
                  <View
                    key={s.subjectId}
                    onClick={() => Taro.navigateTo({ url: subjectDetailUrl(s) })}
                    className="motion-card bg-white"
                    style={{
                      padding: '25rpx 24rpx',
                      borderRadius: '16rpx',
                      border: '1rpx solid #E1E7EF',
                      borderLeft: `5rpx solid ${meta.color}`,
                      boxShadow: '0 14rpx 34rpx -28rpx rgba(24,50,84,0.5)'
                    }}
                  >
                    <View className="flex items-center justify-between" style={{ gap: '14rpx' }}>
                      <View className="flex items-center" style={{ minWidth: 0, gap: '10rpx' }}>
                        <Text
                          style={{
                            display: 'inline-block',
                            padding: '5rpx 11rpx',
                            borderRadius: '8rpx',
                            backgroundColor: meta.soft,
                            fontSize: '20rpx',
                            color: meta.color,
                            fontWeight: 700,
                            lineHeight: 1.2
                          }}
                        >
                          {meta.label}
                        </Text>
                        <Text style={{ color: '#748094', fontSize: '21rpx' }}>{scopeLabel(s)}</Text>
                      </View>
                      {showPersonalVotingState && (
                        <View className="flex items-center" style={{ flexShrink: 0, gap: '5rpx' }}>
                          <MiniIcon name="check" size={20} color="#197A5A" />
                          <Text style={{ color: '#197A5A', fontSize: '20rpx', fontWeight: 600 }}>已投</Text>
                        </View>
                      )}
                    </View>

                    <Text style={{ display: 'block', marginTop: '14rpx', color: '#172238', fontSize: '29rpx', fontWeight: 700, lineHeight: 1.45 }}>
                      {s.title}
                    </Text>

                    <View className="flex items-center" style={{ marginTop: '15rpx', gap: '7rpx' }}>
                      <MiniIcon name="clock" size={20} color={tab === 'VOTING' ? '#A9500D' : '#748094'} />
                      <Text style={{ color: tab === 'VOTING' ? '#8A430A' : '#647184', fontSize: '22rpx' }}>
                        {subjectTimelineLabel(s)}
                      </Text>
                    </View>

                    {progress && (tab === 'VOTING' || tab === 'CLOSED' || tab === 'SETTLED') && (
                      <DualProgress progress={progress} />
                    )}
                    {!progress && progressErrorIds.has(s.subjectId) && (
                      <View className="flex items-center" style={{ marginTop: '18rpx', padding: '14rpx 16rpx', borderRadius: '10rpx', backgroundColor: '#FFF9EE', gap: '8rpx' }}>
                        <MiniIcon name="alert" size={21} color="#A45C10" />
                        <Text className="flex-1" style={{ minWidth: 0, color: '#78501F', fontSize: '20rpx' }}>
                          参与进度暂不可用，下拉刷新后重试
                        </Text>
                      </View>
                    )}

                    <View className="flex items-center justify-end" style={{ marginTop: '18rpx', paddingTop: '16rpx', borderTop: '1rpx solid #E7EBF1' }}>
                      <View
                        onClick={(event) => {
                          event.stopPropagation()
                          Taro.navigateTo({ url: subjectDetailUrl(s) })
                        }}
                        ariaRole="button"
                        ariaLabel={progressActionLabel(s)}
                        className="motion-press flex items-center"
                        style={{
                          minHeight: '54rpx',
                          padding: '0 13rpx 0 16rpx',
                          borderRadius: '10rpx',
                          backgroundColor: showPersonalVotingState ? '#F2F4F7' : '#EAF1FB',
                          gap: '4rpx'
                        }}
                      >
                        <Text style={{ color: showPersonalVotingState ? '#647184' : '#1B4F9C', fontSize: '22rpx', fontWeight: 700 }}>
                          {progressActionLabel(s)}
                        </Text>
                        <MiniIcon name="chevron-right" size={21} color={showPersonalVotingState ? '#748094' : '#1B4F9C'} stroke={2.3} />
                      </View>
                    </View>
                  </View>
                )
              })}
            </View>
          )}
        </View>
      </View>
    </View>
  )
}
