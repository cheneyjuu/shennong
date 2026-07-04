import { View, Text, ScrollView } from '@tarojs/components'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

type TopicType = 'GENERAL' | 'MAJOR' | 'ELECTION'
type VoteChoice = 'SUPPORT' | 'AGAINST' | 'ABSTAIN'
type VoteOutcome = 'PASSED' | 'REJECTED' | 'PENDING'

const TYPE_META: Record<TopicType, { label: string; color: string; soft: string }> = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA' },
  ELECTION: { label: '业委会选举', color: '#0E9DA8', soft: '#E2F4F5' }
}

const CHOICE_META: Record<VoteChoice, { label: string; color: string; icon: MiniIconName }> = {
  SUPPORT: { label: '赞成', color: '#2E9E5B', icon: 'thumb-up' },
  AGAINST: { label: '反对', color: '#D14343', icon: 'thumb-down' },
  ABSTAIN: { label: '弃权', color: '#5A6677', icon: 'minus-circle' }
}

const OUTCOME_META: Record<VoteOutcome, { label: string; color: string }> = {
  PASSED: { label: '已通过', color: '#2E9E5B' },
  REJECTED: { label: '未通过', color: '#D14343' },
  PENDING: { label: '核算中', color: '#E08A1E' }
}

const VOTE_HISTORY = [
  {
    topicId: 't1',
    type: 'MAJOR' as TopicType,
    title: '关于 3 号楼 2 单元电梯更新工程的表决',
    choice: 'SUPPORT' as VoteChoice,
    outcome: 'PASSED' as VoteOutcome,
    byProperty: '3号楼 1802',
    date: '2026-06-20'
  },
  {
    topicId: 't2',
    type: 'GENERAL' as TopicType,
    title: '车库防水维修费用动用方案',
    choice: 'ABSTAIN' as VoteChoice,
    outcome: 'PENDING' as VoteOutcome,
    byProperty: '1号楼 902',
    date: '2026-06-16'
  },
  {
    topicId: 't3',
    type: 'ELECTION' as TopicType,
    title: '第二届业主委员会委员补选',
    choice: 'SUPPORT' as VoteChoice,
    outcome: 'PASSED' as VoteOutcome,
    byProperty: '3号楼 1802',
    date: '2026-05-28'
  }
]

export default function VoteHistory() {
  return (
    <View
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: '#F4F6FA'
      }}
    >
      <OwnerNavHeader title="我的投票历史" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View className="flex flex-col" style={{ gap: '24rpx', padding: '24rpx 32rpx calc(48rpx + env(safe-area-inset-bottom))' }}>
          {VOTE_HISTORY.map((v) => {
            const type = TYPE_META[v.type]
            const choice = CHOICE_META[v.choice]
            const outcome = OUTCOME_META[v.outcome]
            return (
              <View
                key={`${v.topicId}-${v.date}`}
                className="bg-white"
                style={{
                  padding: '32rpx',
                  borderRadius: '24rpx',
                  boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
                }}
              >
                <View className="flex items-center" style={{ gap: '16rpx', marginBottom: '16rpx' }}>
                  <View
                    style={{
                      padding: '4rpx 14rpx',
                      borderRadius: '12rpx',
                      backgroundColor: type.soft
                    }}
                  >
                    <Text style={{ fontSize: '22rpx', color: type.color, fontWeight: 600 }}>
                      {type.label}
                    </Text>
                  </View>
                  <Text
                    style={{
                      marginLeft: 'auto',
                      fontSize: '22rpx',
                      fontWeight: 600,
                      color: outcome.color
                    }}
                  >
                    结果：{outcome.label}
                  </Text>
                </View>

                <Text
                  style={{
                    display: 'block',
                    fontSize: '29rpx',
                    fontWeight: 600,
                    color: '#1A2230',
                    lineHeight: 1.45
                  }}
                >
                  {v.title}
                </Text>

                <View
                  className="flex items-center justify-between"
                  style={{
                    marginTop: '24rpx',
                    paddingTop: '24rpx',
                    borderTop: '1rpx solid #ECEEF2',
                    gap: '20rpx'
                  }}
                >
                  <View className="flex items-center" style={{ gap: '12rpx' }}>
                    <MiniIcon name={choice.icon} size={32} color={choice.color} stroke={3} />
                    <Text style={{ fontSize: '26rpx', fontWeight: 600, color: choice.color }}>
                      我投：{choice.label}
                    </Text>
                  </View>
                  <Text className="shrink-0" style={{ fontSize: '23rpx', color: '#8A93A2' }}>
                    {v.byProperty} · {v.date}
                  </Text>
                </View>
              </View>
            )
          })}
        </View>
      </ScrollView>
    </View>
  )
}
