import { View, Text } from '@tarojs/components'
import { ReactNode } from 'react'

export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'tech' | 'neutral' | 'info'

const TONE_STYLES: Record<Tone, { bg: string; color: string }> = {
  primary: { bg: '#E8F0FB', color: '#143C78' },
  success: { bg: '#E8F6EE', color: '#1F7A45' },
  warning: { bg: '#FDF1E6', color: '#A85F1F' },
  danger: { bg: '#FCEAEA', color: '#A32F2F' },
  tech: { bg: '#E6F6FA', color: '#0E5F73' },
  neutral: { bg: '#F1F5F9', color: '#5A6677' },
  info: { bg: '#E8F0FB', color: '#143C78' }
}

interface Props {
  tone: Tone
  children: ReactNode
}

export function StatusChip({ tone, children }: Props) {
  const s = TONE_STYLES[tone]
  return (
    <View
      className="inline-flex items-center px-2 rounded text-xs font-medium"
      style={{ paddingTop: '2rpx', paddingBottom: '2rpx', backgroundColor: s.bg, color: s.color }}
    >
      <Text>{children}</Text>
    </View>
  )
}
