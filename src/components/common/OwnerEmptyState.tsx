// 关联业务：业主端列表在没有当前阶段数据时，说明范围与下一步，不把“暂无”误解为加载失败。
import { Text, View } from '@tarojs/components'
import MiniIcon, { type MiniIconName } from './MiniIcon'

interface OwnerEmptyStateProps {
  icon: MiniIconName
  title: string
  description: string
  iconColor: string
  iconBackground: string
  actionLabel?: string
  onAction?: () => void
}

export default function OwnerEmptyState({
  icon,
  title,
  description,
  iconColor,
  iconBackground,
  actionLabel,
  onAction
}: OwnerEmptyStateProps) {
  return (
    <View
      className="motion-stagger motion-stagger-1 flex flex-col items-center justify-center"
      style={{
        width: '100%',
        minHeight: '304rpx',
        boxSizing: 'border-box',
        padding: '42rpx 36rpx',
        border: '1rpx solid #E1E7EF',
        borderRadius: '16rpx',
        backgroundColor: '#FFFFFF',
        backgroundImage: 'linear-gradient(180deg, #FFFFFF 0%, #FBFCFE 100%)',
        boxShadow: '0 16rpx 36rpx -28rpx rgba(24, 50, 84, 0.42)'
      }}
    >
      <View
        className="flex items-center justify-center"
        style={{
          width: '94rpx',
          height: '94rpx',
          borderRadius: '24rpx',
          backgroundColor: iconBackground,
          boxShadow: '0 10rpx 24rpx -20rpx rgba(24,50,84,0.5)'
        }}
      >
        <MiniIcon name={icon} size={44} color={iconColor} />
      </View>

      <Text style={{ display: 'block', marginTop: '24rpx', color: '#172238', fontSize: '30rpx', fontWeight: 700, textAlign: 'center' }}>
        {title}
      </Text>
      <Text
        style={{
          display: 'block',
          maxWidth: '570rpx',
          marginTop: '10rpx',
          color: '#647184',
          fontSize: '23rpx',
          lineHeight: 1.6,
          textAlign: 'center'
        }}
      >
        {description}
      </Text>

      {actionLabel && onAction && (
        <View
          onClick={onAction}
          className="motion-press flex items-center justify-center"
          style={{
            minWidth: '208rpx',
            height: '72rpx',
            marginTop: '28rpx',
            padding: '0 28rpx',
            borderRadius: '12rpx',
            backgroundColor: iconBackground,
            gap: '8rpx'
          }}
        >
          <Text style={{ color: iconColor, fontSize: '24rpx', fontWeight: 700 }}>{actionLabel}</Text>
          <MiniIcon name="chevron-right" size={22} color={iconColor} />
        </View>
      )}
    </View>
  )
}
