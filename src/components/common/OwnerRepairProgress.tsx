/**
 * 关联业务：向业主清晰呈现报修单从提交到评价的简化处理进度，不暴露物业内部治理与资金状态。
 */
import { View, Text } from '@tarojs/components'
import { repairStep, REPAIR_STEPS } from '@/lib/repair-view'
import type { RepairStatus } from '@/lib/repair'
import MiniIcon from './MiniIcon'

interface OwnerRepairProgressProps {
  status: RepairStatus
  compact?: boolean
}

export default function OwnerRepairProgress({ status, compact = false }: OwnerRepairProgressProps) {
  const currentIndex = Math.min(Math.max(repairStep(status) - 1, 0), REPAIR_STEPS.length - 1)
  const circleSize = compact ? 28 : 38
  const iconSize = compact ? 16 : 22
  const labelSize = compact ? 18 : 21

  return (
    <View className="flex" style={{ marginTop: compact ? '18rpx' : '28rpx' }}>
      {REPAIR_STEPS.map((step, index) => {
        const completed = index < currentIndex
        const active = index === currentIndex
        const reached = completed || active
        const activeStepCompleted = active && (
          (status === 'COMPLETED' && index === 2)
          || ((status === 'EVALUATED' || status === 'ARCHIVED') && index === 3)
        )
        const currentIcon = index === 0 || activeStepCompleted ? 'check' : 'clock'
        const activeColor = activeStepCompleted ? '#2E9E5B' : '#1B4F9C'

        return (
          <View key={step} style={{ flex: 1, position: 'relative', minWidth: 0 }}>
            {index < REPAIR_STEPS.length - 1 && (
              <View
                style={{
                  position: 'absolute',
                  top: `${circleSize / 2}rpx`,
                  left: '50%',
                  width: '100%',
                  height: compact ? '3rpx' : '4rpx',
                  backgroundColor: completed ? '#1B4F9C' : '#ECEEF2',
                  zIndex: 0
                }}
              />
            )}
            <View className="flex flex-col items-center" style={{ position: 'relative', zIndex: 1, width: '100%' }}>
              <View
                className="flex items-center justify-center"
                style={{
                  width: `${circleSize}rpx`,
                  height: `${circleSize}rpx`,
                  borderRadius: '999rpx',
                  backgroundColor: reached ? (active ? activeColor : '#1B4F9C') : '#ECEEF2'
                }}
              >
                {reached && <MiniIcon name={completed ? 'check' : currentIcon} size={iconSize} color="#FFFFFF" />}
              </View>
              <Text
                style={{
                  display: 'block',
                  width: '100%',
                  marginTop: compact ? '6rpx' : '8rpx',
                  textAlign: 'center',
                  fontSize: `${labelSize}rpx`,
                  color: reached ? '#1A2230' : '#8A93A2',
                  whiteSpace: 'nowrap'
                }}
              >
                {step}
              </Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}
