// 关联业务：统一业主端议题与报修列表的状态筛选，保持高频切换清晰、稳定且可触达。
import { Text, View } from '@tarojs/components'

export interface OwnerSegmentOption<Key extends string> {
  key: Key
  label: string
  count?: number
}

interface OwnerSegmentedControlProps<Key extends string> {
  value: Key
  options: OwnerSegmentOption<Key>[]
  tone?: 'light' | 'floating'
  onChange: (value: Key) => void
}

export default function OwnerSegmentedControl<Key extends string>({
  value,
  options,
  tone = 'light',
  onChange
}: OwnerSegmentedControlProps<Key>) {
  const isFloating = tone === 'floating'

  return (
    <View
      className="flex"
      style={{
        width: '100%',
        padding: '6rpx',
        boxSizing: 'border-box',
        border: isFloating ? '1rpx solid rgba(216,225,236,0.96)' : '1rpx solid #DDE4ED',
        borderRadius: '16rpx',
        backgroundColor: isFloating ? '#F6F8FB' : '#E9EDF3',
        boxShadow: isFloating
          ? '0 18rpx 42rpx -18rpx rgba(10,38,72,0.38), 0 3rpx 10rpx rgba(21,52,88,0.08)'
          : 'none',
        gap: '4rpx'
      }}
    >
      {options.map((option) => {
        const selected = option.key === value
        return (
          <View
            key={option.key}
            onClick={() => onChange(option.key)}
            className="motion-tab-item flex flex-1 items-center justify-center"
            style={{
              minWidth: 0,
              height: '68rpx',
              padding: '0 6rpx',
              border: selected ? '1rpx solid #E1E7EF' : '1rpx solid transparent',
              borderRadius: '11rpx',
              backgroundColor: selected ? '#FFFFFF' : 'transparent',
              boxShadow: selected
                ? '0 4rpx 12rpx rgba(24, 50, 84, 0.1)'
                : 'none',
              gap: '5rpx'
            }}
          >
            <Text
              style={{
                minWidth: 0,
                color: selected ? '#1B4F9C' : '#647184',
                fontSize: '24rpx',
                fontWeight: selected ? 700 : 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {option.label}
            </Text>
            {typeof option.count === 'number' && option.count > 0 && (
              <Text
                style={{
                  flexShrink: 0,
                  color: selected ? '#1B4F9C' : '#8791A0',
                  fontSize: '19rpx',
                  fontWeight: 600
                }}
              >
                {option.count}
              </Text>
            )}
          </View>
        )
      })}
    </View>
  )
}
