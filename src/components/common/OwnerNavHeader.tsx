import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { ReactNode } from 'react'
import MockStatusBar from './MockStatusBar'
import MiniIcon from './MiniIcon'

interface Props {
  title: string
  right?: ReactNode
  light?: boolean
  transparent?: boolean
  onBack?: () => void
}

export default function OwnerNavHeader({ title, right, light = false, transparent = false, onBack }: Props) {
  const color = light ? '#FFFFFF' : '#1A2230'

  return (
    <View
      style={{
        backgroundColor: transparent ? 'transparent' : '#FFFFFF',
        borderBottom: transparent ? 'none' : '1rpx solid #ECEEF2'
      }}
    >
      <MockStatusBar light={light} />
      <View
        className="motion-nav-enter flex items-center"
        style={{
          height: '88rpx',
          padding: '0 16rpx'
        }}
      >
        <View
          className="motion-press flex items-center justify-center"
          onClick={onBack ?? (() => Taro.navigateBack())}
          style={{ width: '72rpx', height: '72rpx' }}
        >
          <MiniIcon name="chevron-left" size={40} color={color} />
        </View>
        <Text
          className="flex-1"
          style={{
            textAlign: 'center',
            fontSize: '34rpx',
            fontWeight: 600,
            color
          }}
        >
          {title}
        </Text>
        <View className="flex items-center justify-end" style={{ width: '72rpx', height: '72rpx' }}>
          {right}
        </View>
      </View>
    </View>
  )
}
