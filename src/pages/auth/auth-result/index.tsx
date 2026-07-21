// 关联业务：展示业主实名认证结果，并返回触发认证的原办理页面。
import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

type ResultState = 'success' | 'fail' | 'pending'

const META: Record<ResultState, { icon: MiniIconName; color: string; bg: string; title: string; desc: string }> = {
  success: {
    icon: 'check',
    color: '#2E9E5B',
    bg: '#E6F4EC',
    title: '认证成功',
    desc: '恭喜，您已完成认证，解锁更多业主权利。'
  },
  fail: {
    icon: 'close',
    color: '#D14343',
    bg: '#FBEAEA',
    title: '认证失败',
    desc: '活体检测多次未通过，您可稍后重试，或前往业委会办公室进行人工身份核验。'
  },
  pending: {
    icon: 'clock',
    color: '#E08A1E',
    bg: '#FBF1E2',
    title: '认证审核中',
    desc: '您的实名信息已提交，正在与公安实名库核验，预计 1～10 分钟内完成，请耐心等待。'
  }
}

export default function AuthResult() {
  const router = useRouter()
  const state = (router.params.state as ResultState) || 'success'
  const returnTo = router.params.return ? decodeURIComponent(router.params.return) : ''
  const meta = META[state] ?? META.success
  const successWithReturn = state === 'success' && Boolean(returnTo)

  function primaryAction() {
    if (successWithReturn) {
      Taro.redirectTo({ url: returnTo })
      return
    }
    if (state === 'success') {
      Taro.switchTab({ url: '/pages/owner/profile/index' })
      return
    }
    if (state === 'fail') {
      Taro.navigateBack()
      return
    }
    Taro.switchTab({ url: '/pages/owner/profile/index' })
  }

  function secondaryAction() {
    Taro.switchTab({ url: '/pages/owner/home/index' })
  }

  return (
    <View className="min-h-screen flex flex-col bg-white">
      <MockStatusBar />
      <View className="flex-1 flex flex-col items-center justify-center" style={{ padding: '0 80rpx', textAlign: 'center' }}>
        <View
          className="flex items-center justify-center"
          style={{
            width: '192rpx',
            height: '192rpx',
            borderRadius: '999rpx',
            backgroundColor: meta.bg
          }}
        >
          <MiniIcon name={meta.icon} size={112} color={meta.color} stroke={7} />
        </View>
        <Text style={{ display: 'block', fontSize: '48rpx', fontWeight: 700, color: '#1A2230', marginTop: '48rpx' }}>
          {meta.title}
        </Text>
        <Text style={{ display: 'block', fontSize: '30rpx', color: '#5A6677', marginTop: '24rpx', lineHeight: 1.7 }}>
          {successWithReturn ? '认证已完成，现在可以返回继续办理。' : meta.desc}
        </Text>
      </View>
      <View style={{ padding: '0 56rpx 80rpx' }}>
        <Button
          onClick={primaryAction}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: state === 'fail' ? '#D14343' : '#2E9E5B',
            color: '#FFFFFF',
            fontSize: '30rpx',
            fontWeight: 600,
            lineHeight: '96rpx'
          }}
        >
          {successWithReturn ? '返回继续投票' : state === 'success' ? '完成' : state === 'fail' ? '重新尝试' : '我知道了'}
        </Button>
        {state === 'fail' && (
          <Button
            onClick={secondaryAction}
            style={{
              marginTop: '24rpx',
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: '#FFFFFF',
              color: '#1A2230',
              border: '1rpx solid #ECEEF2',
              fontSize: '30rpx',
              fontWeight: 600,
              lineHeight: '96rpx'
            }}
          >
            返回首页
          </Button>
        )}
      </View>
    </View>
  )
}
