import { View, Text } from '@tarojs/components'
import { ReactNode } from 'react'

interface Props {
  title?: string
  desc?: string
  extra?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}

/** 卡片块（与 yaochi SectionCard 同心智）。 */
export function SectionCard({ title, desc, extra, children, className = '', bodyClassName = 'p-4' }: Props) {
  return (
    <View className={`mx-4 my-3 bg-white rounded-card overflow-hidden ${className}`}>
      {(title || extra) && (
        <View className="flex items-center justify-between px-4 py-3 border-b border-neutral-200">
          <View className="flex-1">
            {title && <Text className="block text-base font-semibold text-neutral-900">{title}</Text>}
            {desc && <Text className="block mt-1 text-xs text-neutral-700">{desc}</Text>}
          </View>
          {extra && <View className="ml-3">{extra}</View>}
        </View>
      )}
      <View className={bodyClassName}>{children}</View>
    </View>
  )
}
