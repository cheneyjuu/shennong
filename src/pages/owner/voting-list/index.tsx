// 关联业务：业主在议事大厅查看公示、投票与结算状态，按法定程序清晰区分每个议题可执行的动作。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listOwnerSubjects, type OwnerSubject, type SubjectStatus } from '@/lib/owner-voting'
import { getSubjectProgress, type SubjectProgress } from '@/lib/voting-progress'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'

/* ─── Tab 与议题类型 token（对齐设计稿） ─── */
const TABS: { key: SubjectStatus; label: string }[] = [
  { key: 'PUBLISHED', label: '公示中' },
  { key: 'VOTING', label: '投票中' },
  { key: 'CLOSED', label: '已截止' },
  { key: 'SETTLED', label: '已结算' }
]

const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB', ring: 44 },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA', ring: 58 },
  ELECTION: { label: '业委会选举', color: '#0E9DA8', soft: '#E2F4F5', ring: 35 }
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

function subjectSummary(subject: OwnerSubject): string {
  if (subject.subjectType === 'MAJOR') {
    return '因 1–6 号楼电梯已运行 14 年，故障频发，拟动用维修资金 286 万元整体更换。'
  }
  if (subject.subjectType === 'ELECTION') {
    return '本届业委会应选 5 名委员，共 8 名候选人，每位业主最多可投 5 票。'
  }
  return '拟将地面临停收费由 5 元/小时调整为 6 元/小时，月卡维持不变。'
}

function progressPct(subject: OwnerSubject, progress?: SubjectProgress): number {
  if (progress) return Math.round(progress.participatingAreaRatio * 100)
  return TYPE_META[subject.subjectType].ring
}

function subjectDetailUrl(subject: OwnerSubject): string {
  return subject.subjectType === 'ELECTION'
    ? `/pages/owner/election/index?id=${subject.subjectId}`
    : `/pages/owner/voting-detail/index?id=${subject.subjectId}`
}

function ProgressRing({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <View
      className="flex items-center justify-center"
      style={{
        width: '116rpx',
        height: '116rpx',
        borderRadius: '999rpx',
        background: `conic-gradient(#1B4F9C ${pct * 3.6}deg, #ECEFF4 0deg)`,
        flexShrink: 0
      }}
    >
      <View
        className="flex flex-col items-center justify-center"
        style={{
          width: '92rpx',
          height: '92rpx',
          borderRadius: '999rpx',
          backgroundColor: '#FFFFFF'
        }}
      >
        <Text style={{ fontSize: '32rpx', lineHeight: 1, fontWeight: 700, color: '#1B4F9C' }}>
          {pct}%
        </Text>
        <Text style={{ fontSize: '18rpx', color: '#8A93A2', marginTop: '5rpx' }}>双过半</Text>
      </View>
    </View>
  )
}

/**
 * 议事大厅——对齐 shennong 设计稿 Voting.tsx。
 *
 * 布局：
 * 1. 顶部白底标题「议事大厅」+ 4 个状态 Tab（带计数）
 * 2. 内容区按 Tab 状态过滤的议题卡片列表
 * 3. 空态时显示投票图标与「暂无 X 的议题」居中
 */
export default function VotingList() {
  const [tab, setTab] = useState<SubjectStatus>('VOTING')
  const [allSubjects, setAllSubjects] = useState<OwnerSubject[]>([])
  const [progressById, setProgressById] = useState<Record<number, SubjectProgress>>({})
  const [loading, setLoading] = useState(true)

  async function reload() {
    setLoading(true)
    try {
      // 一次拉所有状态供 Tab 计数；列表按当前 tab 过滤
      const list = await listOwnerSubjects({ size: 50 })
      setAllSubjects(list)
      const progressPairs = await Promise.all(
        list.map(async (subject) => {
          if (subject.status !== 'VOTING' && subject.status !== 'SETTLED' && subject.status !== 'CLOSED') {
            return null
          }
          try {
            return [subject.subjectId, await getSubjectProgress(subject.subjectId)] as const
          } catch {
            return null
          }
        })
      )
      const next: Record<number, SubjectProgress> = {}
      progressPairs.forEach((pair) => {
        if (pair) next[pair[0]] = pair[1]
      })
      setProgressById(next)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  const filtered = allSubjects.filter((s) => s.status === tab)

  return (
    <View className="min-h-screen flex flex-col motion-screen-enter" style={{ backgroundColor: '#F4F6FA' }}>
      {/* 顶部标题 + Tab 栏 */}
      <View className="bg-white sticky top-0 z-10">
        <MockStatusBar />
        <View
          className="text-center"
          style={{ padding: '0 0 16rpx', fontSize: '34rpx', fontWeight: 600, color: '#1A2230' }}
        >
          <Text>议事大厅</Text>
        </View>
        <View className="flex" style={{ borderBottom: '1rpx solid #ECEEF2' }}>
          {TABS.map((t) => {
            const on = tab === t.key
            const count = allSubjects.filter((x) => x.status === t.key).length
            return (
              <View
                key={t.key}
                className={`motion-tab-item flex-1 relative text-center${on ? ' is-active' : ''}`}
                onClick={() => setTab(t.key)}
                style={{ padding: '8rpx 0 20rpx' }}
              >
                <Text
                  style={{
                    fontSize: '28rpx',
                    fontWeight: on ? 600 : 400,
                    color: on ? '#1B4F9C' : '#5A6677'
                  }}
                >
                  {t.label}
                </Text>
                {count > 0 && (
                  <Text style={{ fontSize: '22rpx', color: '#8A93A2', marginLeft: '4rpx' }}>
                    {count}
                  </Text>
                )}
                {on && (
                  <View
                    className="absolute"
                    style={{
                      left: '50%',
                      bottom: 0,
                      transform: 'translateX(-50%)',
                      width: '48rpx',
                      height: '6rpx',
                      borderRadius: '6rpx',
                      backgroundColor: '#1B4F9C'
                    }}
                  />
                )}
              </View>
            )
          })}
        </View>
      </View>

      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx 200rpx' }}>
          {loading ? (
            <CardListSkeleton count={3} cardHeight="248rpx" />
          ) : filtered.length === 0 ? (
            <View
              className="flex flex-col items-center"
              style={{ marginTop: '200rpx' }}
            >
              <MiniIcon name="vote" size={80} color="#8A93A2" />
              <Text style={{ fontSize: '28rpx', color: '#8A93A2', marginTop: '24rpx' }}>
                暂无{STATUS_EMPTY_LABEL[tab]}的议题
              </Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '24rpx' }}>
            {filtered.map((s) => {
              const meta = TYPE_META[s.subjectType]
              const pct = progressPct(s, progressById[s.subjectId])
              return (
                <View
                  key={s.subjectId}
                  onClick={() => Taro.navigateTo({ url: subjectDetailUrl(s) })}
                  className="motion-card bg-white"
                  style={{
                    padding: '32rpx',
                    borderRadius: '24rpx',
                    boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                  }}
                >
                  <View className="flex items-start" style={{ gap: '18rpx' }}>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <Text
                        style={{
                          display: 'inline-block',
                          padding: '7rpx 14rpx',
                          borderRadius: '8rpx',
                          backgroundColor: meta.soft,
                          fontSize: '22rpx',
                          color: meta.color,
                          fontWeight: 600,
                          lineHeight: 1.2
                        }}
                      >
                        {meta.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: '30rpx',
                          fontWeight: 600,
                          color: '#1A2230',
                          lineHeight: 1.45,
                          display: 'block',
                          marginTop: '16rpx'
                        }}
                      >
                        {s.title}
                      </Text>
                      <Text
                        style={{
                          fontSize: '24rpx',
                          color: '#5A6677',
                          lineHeight: 1.55,
                          display: 'block',
                          marginTop: '12rpx'
                        }}
                      >
                        {subjectSummary(s)}
                      </Text>
                      <View className="flex items-center" style={{ gap: '24rpx', marginTop: '20rpx' }}>
                        {tab === 'VOTING' && (
                          <Text style={{ fontSize: '25rpx', color: '#56647A' }}>
                            {fmtDeadline(s.voteEndAt)}
                          </Text>
                        )}
                        {tab === 'PUBLISHED' && (
                          <Text style={{ fontSize: '25rpx', color: '#56647A' }}>
                            公示期至 {s.voteEndAt?.slice(5, 10) ?? '-'}
                          </Text>
                        )}
                        {(tab === 'CLOSED' || tab === 'SETTLED') && (
                          <Text style={{ fontSize: '25rpx', color: '#56647A' }}>
                            截止 {s.voteEndAt?.slice(0, 10) ?? '-'}
                          </Text>
                        )}
                      </View>
                    </View>
                    {(tab === 'VOTING' || tab === 'SETTLED' || tab === 'CLOSED') && (
                      <View style={{ paddingTop: '12rpx', flexShrink: 0 }}>
                        <ProgressRing value={pct} />
                      </View>
                    )}
                    {tab === 'PUBLISHED' && (
                      <View style={{ paddingTop: '4rpx', flexShrink: 0 }}>
                        <MiniIcon name="chevron-right" size={40} color="#8A93A2" stroke={2} />
                      </View>
                    )}
                  </View>
                </View>
              )
            })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
