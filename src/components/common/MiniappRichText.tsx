// 关联业务：统一承载业主端公告、表决和维修正文的盘古文档主题展示。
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
  return <RichText nodes={nodes} mode="compat" />
}
