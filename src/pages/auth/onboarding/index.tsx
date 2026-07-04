import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import MockStatusBar from '@/components/common/MockStatusBar'

type SlideKind = 'vote' | 'scale' | 'shield'

const SLIDES: { kind: SlideKind; title: string; desc: string }[] = [
  {
    kind: 'vote',
    title: '你的小区，你来做主',
    desc: '实名参与小区议事投票，一般决议、重大决议、业委会选举，业主自治从这里开始。'
  },
  {
    kind: 'scale',
    title: '双过半，决议才合法',
    desc: '参与表决的专有面积与人数均需达到 2/3，议题方再过半，决议方可依法生效。'
  },
  {
    kind: 'shield',
    title: '分级认证，安全可信',
    desc: 'L2 实名参与一般决议，重大决议须 L3 刷脸。每一票均司法链存证，公开可查。'
  }
]

function goLogin() {
  Taro.reLaunch({ url: '/pages/auth/login/index' })
}

function OnboardingIcon({ kind }: { kind: SlideKind }) {
  if (kind === 'vote') {
    return (
      <View style={{ width: '120rpx', height: '120rpx', position: 'relative' }}>
        <View
          style={{
            position: 'absolute',
            left: '26rpx',
            top: '34rpx',
            width: '68rpx',
            height: '52rpx',
            border: '5rpx solid #FFFFFF',
            borderRadius: '10rpx'
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: '40rpx',
            top: '18rpx',
            width: '40rpx',
            height: '32rpx',
            border: '5rpx solid #FFFFFF',
            borderBottom: 'none',
            borderRadius: '8rpx 8rpx 0 0',
            transform: 'skew(-8deg)'
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: '42rpx',
            top: '56rpx',
            width: '36rpx',
            height: '18rpx',
            borderLeft: '6rpx solid #FFFFFF',
            borderBottom: '6rpx solid #FFFFFF',
            transform: 'rotate(-45deg)'
          }}
        />
      </View>
    )
  }

  if (kind === 'scale') {
    return (
      <View style={{ width: '120rpx', height: '120rpx', position: 'relative' }}>
        <View style={{ position: 'absolute', left: '56rpx', top: '24rpx', width: '8rpx', height: '66rpx', backgroundColor: '#FFFFFF', borderRadius: '999rpx' }} />
        <View style={{ position: 'absolute', left: '26rpx', top: '38rpx', width: '68rpx', height: '6rpx', backgroundColor: '#FFFFFF', borderRadius: '999rpx' }} />
        <View style={{ position: 'absolute', left: '33rpx', top: '42rpx', width: '28rpx', height: '36rpx', borderLeft: '4rpx solid #FFFFFF', borderRight: '4rpx solid #FFFFFF', transform: 'skew(-18deg)' }} />
        <View style={{ position: 'absolute', right: '33rpx', top: '42rpx', width: '28rpx', height: '36rpx', borderLeft: '4rpx solid #FFFFFF', borderRight: '4rpx solid #FFFFFF', transform: 'skew(18deg)' }} />
        <View style={{ position: 'absolute', left: '24rpx', top: '76rpx', width: '42rpx', height: '6rpx', backgroundColor: '#FFFFFF', borderRadius: '999rpx' }} />
        <View style={{ position: 'absolute', right: '24rpx', top: '76rpx', width: '42rpx', height: '6rpx', backgroundColor: '#FFFFFF', borderRadius: '999rpx' }} />
        <View style={{ position: 'absolute', left: '42rpx', top: '88rpx', width: '36rpx', height: '6rpx', backgroundColor: '#FFFFFF', borderRadius: '999rpx' }} />
      </View>
    )
  }

  return (
    <View style={{ width: '120rpx', height: '120rpx', position: 'relative' }}>
      <View
        style={{
          position: 'absolute',
          left: '30rpx',
          top: '16rpx',
          width: '60rpx',
          height: '76rpx',
          border: '5rpx solid #FFFFFF',
          borderRadius: '30rpx 30rpx 18rpx 18rpx',
          transform: 'perspective(100rpx) rotateX(8deg)'
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: '43rpx',
          top: '50rpx',
          width: '34rpx',
          height: '18rpx',
          borderLeft: '6rpx solid #FFFFFF',
          borderBottom: '6rpx solid #FFFFFF',
          transform: 'rotate(-45deg)'
        }}
      />
    </View>
  )
}

export default function Onboarding() {
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#1B4F9C' }}>
      <MockStatusBar light />
      <View className="flex justify-end" style={{ padding: '2rpx 48rpx 0' }}>
        <Text onClick={goLogin} style={{ color: 'rgba(255,255,255,0.8)', fontSize: '28rpx' }}>
          跳过
        </Text>
      </View>

      <View
        className="flex-1 flex flex-col items-center justify-center text-center"
        style={{ padding: '0 80rpx' }}
      >
        <View
          className="flex items-center justify-center"
          style={{
            width: '264rpx',
            height: '264rpx',
            borderRadius: '72rpx',
            backgroundColor: 'rgba(255,255,255,0.12)',
            marginBottom: '80rpx'
          }}
        >
          <OnboardingIcon kind={slide.kind} />
        </View>
        <Text style={{ fontSize: '48rpx', fontWeight: 700, color: '#FFFFFF' }}>
          {slide.title}
        </Text>
        <Text
          style={{
            display: 'block',
            fontSize: '30rpx',
            color: 'rgba(255,255,255,0.82)',
            marginTop: '28rpx',
            lineHeight: 1.7
          }}
        >
          {slide.desc}
        </Text>
      </View>

      <View className="flex justify-center" style={{ gap: '16rpx', marginBottom: '64rpx' }}>
        {SLIDES.map((item, i) => (
          <View
            key={item.title}
            style={{
              width: i === index ? '44rpx' : '14rpx',
              height: '14rpx',
              borderRadius: '999rpx',
              backgroundColor: i === index ? '#FFFFFF' : 'rgba(255,255,255,0.4)'
            }}
          />
        ))}
      </View>

      <View style={{ padding: '0 48rpx calc(80rpx + env(safe-area-inset-bottom))' }}>
        <View
          onClick={() => (last ? goLogin() : setIndex(index + 1))}
          className="flex items-center justify-center"
          style={{
            height: '100rpx',
            borderRadius: '20rpx',
            backgroundColor: '#FFFFFF'
          }}
        >
          <Text style={{ color: '#1B4F9C', fontSize: '32rpx', fontWeight: 600 }}>
            {last ? '立即开始' : '下一步'}
          </Text>
        </View>
      </View>
    </View>
  )
}
