// 关联业务：向业主说明表决结果中哪些来自实际票，哪些是按生效规则认定的未反馈票。
import { Text, View } from '@tarojs/components'
import type { VotingNonResponseSummary } from '@/lib/voting-result'

const CHOICE_LABEL: Record<NonNullable<VotingNonResponseSummary['majorityChoice']>, string> = {
  SUPPORT: '同意',
  AGAINST: '不同意',
  ABSTAIN: '弃权'
}

export function NonResponseTallySummary({ summary }: { summary?: VotingNonResponseSummary | null }) {
  if (!summary) return null
  const explanation = summary.policy === 'FOLLOW_MAJORITY'
    ? `实际有效票的人数多数和面积多数均为“${summary.majorityChoice ? CHOICE_LABEL[summary.majorityChoice] : '待核对'}”，符合规则的未反馈票按该意见计入。`
    : summary.policy === 'ABSTAIN'
      ? '符合规则的未反馈票按弃权计入。'
      : `已有效送达但未反馈的 ${summary.eligibleOwnerCount} 人 / ${summary.eligibleArea} ㎡未计入参与。`

  return (
    <View style={{ marginTop: '14rpx', paddingTop: '14rpx', borderTop: '1rpx solid #D9E0E9' }}>
      <Text style={{ display: 'block', color: '#5A6677', fontSize: '22rpx', lineHeight: 1.6 }}>
        实际有效票：涉及 {summary.actual.participatingOwnerCount} 人 / {summary.actual.participatingArea} ㎡
      </Text>
      <Text style={{ display: 'block', marginTop: '4rpx', color: '#5A6677', fontSize: '22rpx', lineHeight: 1.6 }}>
        依规则认定：涉及 {summary.deemed.participatingOwnerCount} 人 / {summary.deemed.participatingArea} ㎡
      </Text>
      <Text style={{ display: 'block', marginTop: '6rpx', color: '#5A6677', fontSize: '21rpx', lineHeight: 1.65 }}>{explanation}</Text>
      {summary.derivationAggregateHash && summary.deemed.participatingArea > 0 && (
        <Text style={{ display: 'block', marginTop: '4rpx', color: '#7B8594', fontSize: '20rpx', lineHeight: 1.6 }}>
          逐条认定依据已留存备查。同一业主名下多个专有部分可能分属两类，来源人数不直接相加。
        </Text>
      )}
    </View>
  )
}
