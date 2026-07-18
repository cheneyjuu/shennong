// 关联业务：列表保留上次成功数据时，明确提示本次同步异常，避免把旧数据误认为实时结果。
import { Text, View } from '@tarojs/components'
import MiniIcon from './MiniIcon'

interface OwnerInlineNoticeProps {
  message: string
  onRetry?: () => void
}

export default function OwnerInlineNotice({ message, onRetry }: OwnerInlineNoticeProps) {
  return (
    <View
      className="flex items-start"
      style={{
        minHeight: '72rpx',
        marginBottom: '16rpx',
        padding: '15rpx 17rpx',
        border: '1rpx solid #F1D5A6',
        borderRadius: '12rpx',
        backgroundColor: '#FFF9EE',
        gap: '10rpx'
      }}
    >
      <MiniIcon name="alert" size={24} color="#A45C10" />
      <Text className="flex-1" style={{ minWidth: 0, color: '#78501F', fontSize: '21rpx', lineHeight: 1.5 }}>
        {message}
      </Text>
      {onRetry && (
        <View
          className="motion-press flex items-center justify-center"
          onClick={onRetry}
          ariaRole="button"
          ariaLabel="重新加载"
          style={{ flexShrink: 0, minWidth: '72rpx', minHeight: '44rpx' }}
        >
          <Text style={{ color: '#8A430A', fontSize: '21rpx', fontWeight: 700 }}>重试</Text>
        </View>
      )}
    </View>
  )
}
