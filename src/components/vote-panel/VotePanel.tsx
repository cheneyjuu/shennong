import { View, Text } from '@tarojs/components'
import { useState } from 'react'
import type { SubjectType, VoteChoice } from '@/lib/owner-voting'

interface Props {
  subjectType: SubjectType
  value: VoteChoice | null
  onChange: (v: VoteChoice) => void
}

const OPTIONS: { value: VoteChoice; label: string; color: string }[] = [
  { value: 'SUPPORT', label: '赞成', color: '#2E9E5B' },
  { value: 'AGAINST', label: '反对', color: '#D14343' },
  { value: 'ABSTAIN', label: '弃权', color: '#5A6677' }
]

/**
 * 投票面板——一般决议 / 重大决议复用此组件（三选一）。
 * 选举类型有候选人多选，由议题详情页单独实现（不复用此面板）。
 */
export function VotePanel({ subjectType, value, onChange }: Props) {
  return (
    <View>
      <Text className="block text-sm font-semibold text-neutral-900 mb-3">
        请选择您的投票意见
        {subjectType === 'MAJOR' && <Text className="ml-1 text-xs text-danger">（重大决议）</Text>}
      </Text>
      <View className="grid grid-cols-3 gap-2">
        {OPTIONS.map((o) => {
          const selected = value === o.value
          return (
            <View
              key={o.value}
              className="rounded-card border-2 p-3 text-center transition-colors"
              style={{
                borderColor: selected ? o.color : '#E5E9EF',
                backgroundColor: selected ? `${o.color}15` : 'white'
              }}
              onClick={() => onChange(o.value)}
            >
              <Text className="block text-base font-semibold" style={{ color: selected ? o.color : '#5A6677' }}>
                {o.label}
              </Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}
