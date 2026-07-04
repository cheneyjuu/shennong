import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import { loadFaceAuthContext, submitFaceAuth, type FaceAuthContext } from '@/lib/face-auth'
import { loadSession, saveSession } from '@/lib/auth'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

/**
 * L3 刷脸认证页——对齐 shennong 设计稿 AuthL3Face.tsx。
 *
 * 布局：
 * 成功后 navigateBack 回上一页；真实活体检测由微信原生核身 UI 承担。
 */
export default function AuthL3Face() {
  const router = useRouter()
  const [context, setContext] = useState<FaceAuthContext | null>(null)
  const [loadingContext, setLoadingContext] = useState(true)
  const [tries, setTries] = useState(0)
  const [failed, setFailed] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [errorText, setErrorText] = useState('')

  const canStart = Boolean(context?.eligible) && !loadingContext && !verifying
  const returnTo = router.params.return ? decodeURIComponent(String(router.params.return)) : ''

  useEffect(() => {
    let active = true
    async function loadContext() {
      setLoadingContext(true)
      try {
        const result = await loadFaceAuthContext()
        if (active) {
          setContext(result)
          setErrorText(result.eligible ? '' : result.reason || '当前登记身份暂不满足微信实名刷脸条件')
        }
      } catch (e) {
        if (active) {
          setErrorText(e instanceof Error ? e.message : '读取实名登记信息失败')
        }
      } finally {
        if (active) setLoadingContext(false)
      }
    }
    loadContext()
    return () => {
      active = false
    }
  }, [])

  async function startVerification() {
    if (!canStart || !context) return
    setFailed(false)
    setErrorText('')
    setVerifying(true)
    try {
      const result = await submitFaceAuth(context)
      if (result.verified) {
        const session = loadSession()
        if (session) {
          saveSession({
            ...session,
            user: {
              ...session.user,
              auth_level: Math.max(session.user.auth_level, result.newAuthLevel)
            }
          })
        }
        const query = returnTo ? `&return=${encodeURIComponent(returnTo)}` : ''
        Taro.redirectTo({ url: `/pages/auth/auth-result/index?state=success${query}` })
      } else {
        setFailed(true)
        setErrorText('刷脸核身未通过')
      }
    } catch (e) {
      setFailed(true)
      setErrorText(e instanceof Error ? e.message : '刷脸核身失败，请重试')
    } finally {
      setVerifying(false)
    }
  }

  function retry() {
    setTries((t) => t + 1)
    setFailed(false)
    setErrorText('')
    setVerifying(false)
  }

  const remaining = 3 - tries - 1
  const successColor = '#2E9E5B'

  return (
    <View
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: '#0B1730' }}
    >
      <OwnerNavHeader title="L3 刷脸认证" light transparent />

      <View className="flex-1 flex flex-col items-center" style={{ padding: '48rpx 64rpx 0' }}>
        {/* 圆形人脸框 */}
        <View
          className="relative flex items-center justify-center"
          style={{
            width: '460rpx',
            height: '460rpx',
            borderRadius: '999rpx',
            background:
              'radial-gradient(circle at 50% 40%, #1B3A6B, #0B1730)',
            border: `6rpx solid ${
              failed
                ? '#D14343'
                : verifying
                ? successColor
                : 'rgba(255,255,255,0.25)'
            }`
          }}
        >
          <MiniIcon name="face" size={180} color="rgba(255,255,255,0.85)" stroke={3} />
          {/* 进度环（微信原生核身进行时） */}
          {verifying && !failed && (
            <View
              className="absolute"
              style={{
                top: '-6rpx',
                left: '-6rpx',
                right: '-6rpx',
                bottom: '-6rpx',
                borderRadius: '999rpx',
                background: `conic-gradient(${successColor} 300deg, transparent 0)`,
                mask: 'radial-gradient(transparent 70%, black 72%)',
                WebkitMask: 'radial-gradient(transparent 70%, black 72%)'
              }}
            />
          )}
        </View>

        {/* 步骤文字 */}
        {!failed ? (
          <View style={{ marginTop: '80rpx', textAlign: 'center' }}>
            {!verifying ? (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  开始微信刷脸核身
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  将使用已登记实名信息调用微信原生刷脸核身
                </Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  核验中
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  请按微信刷脸页面提示完成动作
                </Text>
              </>
            )}
          </View>
        ) : (
          /* 失败态 */
          <View className="flex flex-col items-center" style={{ marginTop: '80rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{
                width: '112rpx',
                height: '112rpx',
                borderRadius: '999rpx',
                backgroundColor: 'rgba(209,67,67,0.15)'
              }}
            >
              <MiniIcon name={remaining >= 0 ? 'alert' : 'close'} size={58} color="#D14343" stroke={4} />
            </View>
            <Text
              style={{
                fontSize: '40rpx',
                fontWeight: 700,
                color: '#FFFFFF',
                marginTop: '32rpx',
                display: 'block'
              }}
            >
              活体检测未通过
            </Text>
            <Text
              style={{
                fontSize: '26rpx',
                color: 'rgba(255,255,255,0.6)',
                marginTop: '16rpx',
                lineHeight: 1.6,
                textAlign: 'center'
              }}
            >
              {remaining >= 0
                ? `${errorText || '未检测到有效活体动作，请在光线充足处重试。'} 剩余 ${remaining + 1} 次机会。`
                : '已连续失败 3 次，请稍后再试或联系业委会人工核验。'}
            </Text>
          </View>
        )}

        {!failed && errorText && !context?.eligible && (
          <Text
            style={{
              display: 'block',
              marginTop: '56rpx',
              fontSize: '24rpx',
              color: '#F5B04C',
              lineHeight: 1.6,
              textAlign: 'center'
            }}
          >
            {errorText}
          </Text>
        )}
      </View>

      <View style={{ padding: '0 64rpx 56rpx' }}>
        {failed ? (
          remaining >= 0 ? (
            <Button
              onClick={retry}
              style={{
                height: '96rpx',
                borderRadius: '16rpx',
                backgroundColor: '#D14343',
                color: '#FFFFFF',
                fontSize: '30rpx',
                fontWeight: 600,
                lineHeight: '96rpx'
              }}
            >
              重新刷脸（剩 {remaining + 1} 次）
            </Button>
          ) : (
            <Button
              onClick={() => Taro.redirectTo({ url: '/pages/auth/auth-result/index?state=fail' })}
              style={{
                height: '96rpx',
                borderRadius: '16rpx',
                backgroundColor: '#1B4F9C',
                color: '#FFFFFF',
                fontSize: '30rpx',
                fontWeight: 600,
                lineHeight: '96rpx'
              }}
            >
              返回
            </Button>
          )
        ) : (
          <Button
            disabled={!canStart}
            onClick={startVerification}
            style={{
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: canStart ? '#2E9E5B' : 'rgba(255,255,255,0.2)',
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 600,
              lineHeight: '96rpx'
            }}
          >
            {verifying
              ? '正在核身...'
              : loadingContext
              ? '正在读取登记信息...'
              : context?.eligible
              ? '开始微信刷脸认证'
              : '暂不能发起刷脸'}
          </Button>
        )}
      </View>
    </View>
  )
}
