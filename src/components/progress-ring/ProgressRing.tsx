import { View, Text } from '@tarojs/components'

interface Props {
  /** 当前进度比例 0-100 */
  value: number
  /** 法定门槛 0-100（如 66.67 = 2/3） */
  threshold: number
  label: string
  passed: boolean
  size?: number
}

/**
 * 双过半进度环——用 SVG 圆弧实现。
 * passed 时显示成功色，否则普通蓝。
 */
export function ProgressRing({ value, threshold, label, passed, size = 120 }: Props) {
  const radius = (size - 16) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(value, 100) / 100)
  const thresholdAngle = (threshold / 100) * 360 - 90
  const color = passed ? '#2E9E5B' : '#1B4F9C'

  return (
    <View className="flex flex-col items-center">
      <View style={{ width: size, height: size, position: 'relative' }}>
        {/* 背景圆 */}
        <View
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: `8rpx solid #E5E9EF`
          }}
        />
        {/* 进度圆——Taro 小程序里 svg 支持有限，这里用简化 CSS 伪进度 */}
        <View
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: `conic-gradient(${color} ${(value / 100) * 360}deg, transparent 0)`,
            mask: 'radial-gradient(transparent 60%, black 62%)',
            WebkitMask: 'radial-gradient(transparent 60%, black 62%)'
          }}
        />
        {/* 门槛刻度（细线） */}
        <View
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 2,
            height: radius,
            backgroundColor: '#D14343',
            transformOrigin: 'top center',
            transform: `translate(-50%, 0) rotate(${thresholdAngle + 90}deg) translateY(-${radius}px)`
          }}
        />
        {/* 中央数字 */}
        <View
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Text style={{ fontSize: '36rpx', fontWeight: 600, color }}>{value.toFixed(1)}%</Text>
          <Text style={{ fontSize: '22rpx', color: '#97A3B5' }}>门槛 {threshold.toFixed(1)}%</Text>
        </View>
      </View>
      <Text className="mt-2 text-sm text-neutral-700">{label}</Text>
    </View>
  )
}
