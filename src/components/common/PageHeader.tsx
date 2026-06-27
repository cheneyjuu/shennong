import { View, Text } from '@tarojs/components'
import { ReactNode } from 'react'

interface Props {
  title: string
  desc?: string
  extra?: ReactNode
}

/** 页面通栏标题（与 yaochi PageHeader 同心智）。 */
export function PageHeader({ title, desc, extra }: Props) {
  return (
    <View className="flex items-start justify-between px-4 py-3 bg-white">
      <View className="flex-1">
        <Text className="block text-lg font-semibold text-neutral-900">{title}</Text>
        {desc && <Text className="block mt-1 text-xs text-neutral-700">{desc}</Text>}
      </View>
      {extra && <View className="ml-3">{extra}</View>}
    </View>
  )
}
