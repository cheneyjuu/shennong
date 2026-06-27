import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listOwnerSubjects, type OwnerSubject, type SubjectStatus } from '@/lib/owner-voting'

/* ─── Tab 与议题类型 token（对齐设计稿） ─── */
const TABS: { key: SubjectStatus; label: string }[] = [
  { key: 'PUBLISHED', label: '公示中' },
  { key: 'VOTING', label: '投票中' },
  { key: 'CLOSED', label: '已截止' },
  { key: 'SETTLED', label: '已结算' }
]

const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA' },
  ELECTION: { label: '选举', color: '#0E9DA8', soft: '#E2F4F5' }
} as const

const STATUS_EMPTY_LABEL: Record<SubjectStatus, string> = {
  PUBLISHED: '公示中',
  VOTING: '投票中',
  CLOSED: '已截止',
  SETTLED: '已结算',
  DRAFT: '草稿',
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

/**
 * 议事大厅——对齐 shennong 设计稿 Voting.tsx。
 *
 * 布局：
 * 1. 顶部白底标题「议事大厅」+ 4 个状态 Tab（带计数）
 * 2. 内容区按 Tab 状态过滤的议题卡片列表
 * 3. 空态时显示「🗳️ 暂无 X 的议题」居中
 */
export default function VotingList() {
  const [tab, setTab] = useState<SubjectStatus>('VOTING')
  const [allSubjects, setAllSubjects] = useState<OwnerSubject[]>([])
  const [loading, setLoading] = useState(true)

  async function reload() {
    setLoading(true)
    try {
      // 一次拉所有状态供 Tab 计数；列表按当前 tab 过滤
      const list = await listOwnerSubjects({ size: 50 })
      setAllSubjects(list)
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
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      {/* 顶部标题 + Tab 栏 */}
      <View className="bg-white sticky top-0 z-10">
        <View
          className="text-center"
          style={{ padding: '24rpx 0 16rpx', fontSize: '34rpx', fontWeight: 600, color: '#1A2230' }}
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
                className="flex-1 relative text-center"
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

      <ScrollView scrollY className="flex-1" style={{ padding: '24rpx 32rpx 200rpx' }}>
        {loading ? (
          <View style={{ padding: '120rpx 0', textAlign: 'center' }}>
            <Text style={{ color: '#8A93A2' }}>加载中…</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View
            className="flex flex-col items-center"
            style={{ marginTop: '200rpx' }}
          >
            <Text style={{ fontSize: '80rpx' }}>🗳️</Text>
            <Text style={{ fontSize: '28rpx', color: '#8A93A2', marginTop: '24rpx' }}>
              暂无{STATUS_EMPTY_LABEL[tab]}的议题
            </Text>
          </View>
        ) : (
          <View className="flex flex-col" style={{ gap: '24rpx' }}>
            {filtered.map((s) => {
              const meta = TYPE_META[s.subjectType]
              return (
                <View
                  key={s.subjectId}
                  onClick={() => Taro.navigateTo({ url: `/pages/owner/voting-detail/index?id=${s.subjectId}` })}
                  className="bg-white"
                  style={{
                    padding: '32rpx',
                    borderRadius: '24rpx',
                    boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                  }}
                >
                  <View className="flex items-center" style={{ gap: '16rpx', marginBottom: '16rpx' }}>
                    <View
                      style={{
                        padding: '4rpx 16rpx',
                        borderRadius: '8rpx',
                        backgroundColor: meta.soft
                      }}
                    >
                      <Text style={{ fontSize: '22rpx', color: meta.color, fontWeight: 600 }}>
                        {meta.label}
                      </Text>
                    </View>
                    {tab === 'SETTLED' && (
                      <Text style={{ fontSize: '22rpx', fontWeight: 600, color: '#2E9E5B' }}>
                        ✓ 已通过
                      </Text>
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: '30rpx',
                      fontWeight: 600,
                      color: '#1A2230',
                      lineHeight: 1.45,
                      display: 'block'
                    }}
                  >
                    {s.title}
                  </Text>
                  <View className="flex items-center" style={{ gap: '24rpx', marginTop: '20rpx' }}>
                    {tab === 'VOTING' && (
                      <Text style={{ fontSize: '24rpx', color: '#E08A1E' }}>
                        ⏰ {fmtDeadline(s.voteEndAt)}
                      </Text>
                    )}
                    {tab === 'PUBLISHED' && (
                      <Text style={{ fontSize: '24rpx', color: '#0E9DA8' }}>
                        公示期至 {s.voteEndAt?.slice(5, 10) ?? '-'}
                      </Text>
                    )}
                    {(tab === 'CLOSED' || tab === 'SETTLED') && (
                      <Text style={{ fontSize: '24rpx', color: '#8A93A2' }}>
                        截止 {s.voteEndAt?.slice(0, 10) ?? '-'}
                      </Text>
                    )}
                  </View>
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>
    </View>
  )
}
