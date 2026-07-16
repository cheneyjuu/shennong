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
  onChange: (value: Key) => void
}

export default function OwnerSegmentedControl<Key extends string>({
  value,
  options,
  onChange
}: OwnerSegmentedControlProps<Key>) {
  return (
    <View
      className="flex"
      style={{
        width: '100%',
        padding: '6rpx',
        borderRadius: '16rpx',
        backgroundColor: '#E7EBF1',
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
              height: '64rpx',
              padding: '0 6rpx',
              borderRadius: '12rpx',
              backgroundColor: selected ? '#FFFFFF' : 'transparent',
              boxShadow: selected ? '0 2rpx 8rpx rgba(24, 42, 70, 0.08)' : 'none',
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
              <Text style={{ flexShrink: 0, color: selected ? '#1B4F9C' : '#8791A0', fontSize: '19rpx', fontWeight: 600 }}>
                {option.count}
              </Text>
            )}
          </View>
        )
      })}
    </View>
  )
}
