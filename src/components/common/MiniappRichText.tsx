import { RichText, Text } from '@tarojs/components'
import { toMiniappRichText } from '@/lib/rich-text'

interface Props {
  html?: string | null
  emptyText?: string
}

export function MiniappRichText({ html, emptyText = '暂无正文' }: Props) {
  const nodes = toMiniappRichText(html)
  if (!nodes) {
    return <Text style={{ color: '#8A93A2', fontSize: '26rpx' }}>{emptyText}</Text>
  }
  return <RichText nodes={nodes} />
}
