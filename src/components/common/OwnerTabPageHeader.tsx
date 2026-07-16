// 关联业务：统一业主端一级服务页的标题、业务说明与微信胶囊避让，帮助用户快速确认当前事务范围。
import { Text, View } from '@tarojs/components'
import { ReactNode } from 'react'
import MockStatusBar, { getMiniProgramCapsuleRightInset } from './MockStatusBar'

interface OwnerTabPageHeaderProps {
  title: string
  description: string
  trailing?: ReactNode
  children?: ReactNode
}

export default function OwnerTabPageHeader({
  title,
  description,
  trailing,
  children
}: OwnerTabPageHeaderProps) {
  const capsuleRightInset = getMiniProgramCapsuleRightInset()

  return (
    <View style={{ backgroundColor: '#F4F6FA' }}>
      <MockStatusBar />
      <View className="motion-nav-enter" style={{ paddingBottom: '18rpx' }}>
        <View
          className="flex items-start justify-between"
          style={{ minHeight: '76rpx', padding: '12rpx 32rpx 0', paddingRight: capsuleRightInset, gap: '20rpx' }}
        >
          <View className="flex-1" style={{ minWidth: 0 }}>
            <Text style={{ display: 'block', color: '#172238', fontSize: '38rpx', fontWeight: 700, lineHeight: 1.25 }}>
              {title}
            </Text>
            <Text style={{ display: 'block', marginTop: '7rpx', color: '#647184', fontSize: '23rpx', lineHeight: 1.45 }}>
              {description}
            </Text>
          </View>
          {trailing && (
            <View className="flex items-center" style={{ flexShrink: 0, minHeight: '64rpx' }}>
              {trailing}
            </View>
          )}
        </View>
        {children && <View style={{ marginTop: '18rpx', padding: '0 32rpx' }}>{children}</View>}
      </View>
    </View>
  )
}
