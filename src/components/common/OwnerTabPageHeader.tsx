// 关联业务：统一业主端一级服务页的标题、当前小区标签、状态筛选与微信胶囊避让。
import { Text, View } from '@tarojs/components'
import { ReactNode } from 'react'
import MockStatusBar, { getMiniProgramCapsuleRightInset } from './MockStatusBar'

const SERVICE_HEADER_BACKGROUND = 'linear-gradient(135deg, #123A6D 0%, #1B4F9C 54%, #2669AE 100%)'
const SERVICE_HEADER_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 48%), linear-gradient(112deg, rgba(255,255,255,0) 42%, rgba(255,255,255,0.08) 100%)'
const SERVICE_HEADER_GRID = 'linear-gradient(rgba(255,255,255,0.32) 1rpx, transparent 1rpx), linear-gradient(90deg, rgba(255,255,255,0.26) 1rpx, transparent 1rpx)'

interface OwnerTabPageHeaderProps {
  title: string
  description: string
  tone?: 'plain' | 'service'
  trailing?: ReactNode
  children?: ReactNode
}

export default function OwnerTabPageHeader({
  title,
  description,
  tone = 'plain',
  trailing,
  children
}: OwnerTabPageHeaderProps) {
  const capsuleRightInset = getMiniProgramCapsuleRightInset()
  const isServiceTone = tone === 'service'
  const hasFloatingFilter = isServiceTone && Boolean(children)

  return (
    <View
      style={{
        position: 'relative',
        backgroundColor: hasFloatingFilter ? '#F4F6FA' : 'transparent'
      }}
    >
      {/* 背景层单独裁切，给筛选控件预留跨越蓝色标题区与内容区的悬浮空间。 */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: hasFloatingFilter ? '46rpx' : 0,
          left: 0,
          overflow: 'hidden',
          backgroundColor: isServiceTone ? '#1B4F9C' : '#F7F9FC',
          backgroundImage: isServiceTone
            ? SERVICE_HEADER_BACKGROUND
            : 'linear-gradient(180deg, #FFFFFF 0%, #F7F9FC 100%)',
          borderBottom: isServiceTone ? '1rpx solid rgba(255,255,255,0.12)' : children ? '1rpx solid #E4E9F0' : 'none',
          boxShadow: children ? '0 16rpx 32rpx -28rpx rgba(18, 58, 109, 0.68)' : 'none'
        }}
      >
        {isServiceTone && (
          <>
            <View
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                pointerEvents: 'none',
                backgroundImage: SERVICE_HEADER_LIGHT
              }}
            />
            {/* 低对比度蓝图网格延续首页的楼宇质感，不与居中标题争夺视觉焦点。 */}
            <View
              style={{
                position: 'absolute',
                top: '8rpx',
                right: '-52rpx',
                width: '330rpx',
                height: '240rpx',
                opacity: 0.09,
                pointerEvents: 'none',
                backgroundImage: SERVICE_HEADER_GRID,
                backgroundSize: '42rpx 42rpx'
              }}
            />
          </>
        )}
      </View>

      <View style={{ position: 'relative', zIndex: 1 }}>
        <MockStatusBar light={isServiceTone} />
      </View>
      <View
        className="motion-nav-enter"
        style={{
          position: 'relative',
          zIndex: 1,
          paddingBottom: hasFloatingFilter ? 0 : '20rpx'
        }}
      >
        {isServiceTone ? (
          <View
            className="flex flex-col items-start justify-center"
            style={{
              minHeight: '112rpx',
              padding: '10rpx 32rpx 0',
              paddingRight: capsuleRightInset,
              boxSizing: 'border-box',
              textAlign: 'left'
            }}
          >
            <View
              className="flex items-center justify-center"
              style={{
                maxWidth: '100%',
                height: '34rpx',
                padding: '0 14rpx',
                border: '1rpx solid rgba(255,255,255,0.16)',
                borderRadius: '8rpx',
                backgroundColor: 'rgba(8,38,76,0.2)',
                boxSizing: 'border-box'
              }}
            >
              <Text
                style={{
                  maxWidth: '100%',
                  color: 'rgba(238,245,255,0.82)',
                  fontSize: '20rpx',
                  fontWeight: 600,
                  lineHeight: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {description}
              </Text>
            </View>
            <Text
              style={{
                display: 'block',
                marginTop: '9rpx',
                color: '#FFFFFF',
                fontSize: '40rpx',
                fontWeight: 700,
                lineHeight: 1.2
              }}
            >
              {title}
            </Text>
            {trailing && (
              <View
                className="flex items-center"
                style={{ position: 'absolute', right: capsuleRightInset, bottom: '16rpx', minHeight: '52rpx' }}
              >
                {trailing}
              </View>
            )}
          </View>
        ) : (
          <View
            className="flex items-center justify-between"
            style={{ minHeight: '88rpx', padding: '12rpx 32rpx 0', paddingRight: capsuleRightInset, gap: '20rpx' }}
          >
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text
                style={{
                  display: 'block',
                  color: '#172238',
                  fontSize: '38rpx',
                  fontWeight: 700,
                  lineHeight: 1.25
                }}
              >
                {title}
              </Text>
              <Text
                style={{
                  display: 'block',
                  marginTop: '7rpx',
                  color: '#647184',
                  fontSize: '23rpx',
                  lineHeight: 1.45
                }}
              >
                {description}
              </Text>
            </View>
            {trailing && (
              <View className="flex items-center" style={{ flexShrink: 0, minHeight: '64rpx' }}>
                {trailing}
              </View>
            )}
          </View>
        )}
        {children && (
          <View style={{ position: 'relative', marginTop: isServiceTone ? '22rpx' : '18rpx', padding: '0 32rpx' }}>
            {children}
          </View>
        )}
      </View>
    </View>
  )
}
