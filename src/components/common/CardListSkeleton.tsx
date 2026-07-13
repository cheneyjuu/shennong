// 关联业务：在议题、维修和责任田数据加载期间保持信息层级稳定，避免用户把网络等待误判为无数据。
import { View } from '@tarojs/components'

interface Props {
  count?: number
  cardHeight?: string
}

export function CardListSkeleton({ count = 3, cardHeight = '196rpx' }: Props) {
  return (
    <View className="flex flex-col" style={{ gap: '20rpx' }}>
      {Array.from({ length: count }).map((_, index) => (
        <View
          key={index}
          className="bg-white"
          style={{
            minHeight: cardHeight,
            padding: '28rpx',
            borderRadius: '20rpx',
            boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.04)'
          }}
        >
          <View className="motion-skeleton" style={{ width: '126rpx', height: '24rpx', borderRadius: '8rpx' }} />
          <View className="motion-skeleton" style={{ width: index % 2 === 0 ? '72%' : '58%', height: '34rpx', borderRadius: '8rpx', marginTop: '22rpx' }} />
          <View className="motion-skeleton" style={{ width: '92%', height: '22rpx', borderRadius: '8rpx', marginTop: '18rpx' }} />
          <View className="motion-skeleton" style={{ width: '46%', height: '22rpx', borderRadius: '8rpx', marginTop: '12rpx' }} />
        </View>
      ))}
    </View>
  )
}
