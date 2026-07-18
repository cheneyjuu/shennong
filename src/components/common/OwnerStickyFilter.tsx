// 关联业务：议题与报修列表滚动时仅保留状态筛选，释放标题占用空间并持续避让微信胶囊。
import { View } from '@tarojs/components'
import { ReactNode } from 'react'
import { getMiniProgramCapsuleBottomInset } from './MockStatusBar'

const HEADER_OVERLAP = '24rpx'

interface OwnerStickyFilterProps {
  stuck: boolean
  children: ReactNode
}

export default function OwnerStickyFilter({ stuck, children }: OwnerStickyFilterProps) {
  return (
    <View
      style={{
        position: 'sticky',
        top: getMiniProgramCapsuleBottomInset(),
        zIndex: 20,
        marginTop: `-${HEADER_OVERLAP}`,
        padding: '0 32rpx 14rpx',
        backgroundImage: `linear-gradient(180deg, transparent 0, transparent ${HEADER_OVERLAP}, #F4F6FA ${HEADER_OVERLAP}, #F4F6FA 100%)`
      }}
    >
      {/* 吸顶后补齐胶囊背后的品牌色；正常位置保持透明，不遮挡标题。 */}
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: `calc(100% - ${HEADER_OVERLAP})`,
          left: 0,
          height: '220rpx',
          pointerEvents: 'none',
          opacity: stuck ? 1 : 0,
          backgroundColor: '#1B4F9C',
          backgroundImage: 'linear-gradient(135deg, #123A6D 0%, #1B4F9C 54%, #2669AE 100%)',
          transition: 'opacity 120ms ease'
        }}
      />
      <View style={{ position: 'relative', zIndex: 1 }}>{children}</View>
    </View>
  )
}
