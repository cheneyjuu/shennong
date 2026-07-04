import { View, Text } from '@tarojs/components'

export default function MockStatusBar({ light = false }: { light?: boolean }) {
  const color = light ? '#FFFFFF' : '#1A2230'
  const muted = light ? 'rgba(255,255,255,0.82)' : '#1A2230'

  return (
    <View
      className="flex items-center justify-between"
      style={{
        height: '100rpx',
        padding: '24rpx 48rpx 0',
        color
      }}
    >
      <Text style={{ fontSize: '28rpx', fontWeight: 600, color, letterSpacing: 0 }}>9:41</Text>
      <View className="flex items-center" style={{ gap: '12rpx' }}>
        <View className="flex items-end" style={{ gap: '3rpx', height: '24rpx' }}>
          {[9, 13, 17].map((height) => (
            <View
              key={height}
              style={{
                width: '5rpx',
                height: `${height}rpx`,
                borderRadius: '999rpx',
                backgroundColor: muted
              }}
            />
          ))}
        </View>
        <View style={{ width: '28rpx', height: '20rpx', position: 'relative' }}>
          <View
            style={{
              position: 'absolute',
              left: '2rpx',
              top: '2rpx',
              width: '24rpx',
              height: '18rpx',
              borderTop: `4rpx solid ${muted}`,
              borderRadius: '50%',
              transform: 'scaleX(1.2)'
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: '8rpx',
              top: '10rpx',
              width: '12rpx',
              height: '9rpx',
              borderTop: `4rpx solid ${muted}`,
              borderRadius: '50%'
            }}
          />
        </View>
        <View
          style={{
            width: '40rpx',
            height: '20rpx',
            border: `3rpx solid ${muted}`,
            borderRadius: '5rpx',
            position: 'relative'
          }}
        >
          <View
            style={{
              position: 'absolute',
              right: '-7rpx',
              top: '5rpx',
              width: '4rpx',
              height: '8rpx',
              borderRadius: '0 4rpx 4rpx 0',
              backgroundColor: muted
            }}
          />
          <View
            style={{
              margin: '3rpx',
              height: '8rpx',
              width: '28rpx',
              borderRadius: '2rpx',
              backgroundColor: muted
            }}
          />
        </View>
      </View>
    </View>
  )
}
