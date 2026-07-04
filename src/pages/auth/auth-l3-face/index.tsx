import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect, useState } from 'react'
import { loadFaceAuthContext, submitFaceAuth, type FaceAuthContext } from '@/lib/face-auth'
import { loadSession, saveSession } from '@/lib/auth'

/**
 * L3 刷脸认证页——对齐 shennong 设计稿 AuthL3Face.tsx。
 *
 * 布局：
 * 成功后 navigateBack 回上一页；真实活体检测由微信原生核身 UI 承担。
 */
export default function AuthL3Face() {
  const [context, setContext] = useState<FaceAuthContext | null>(null)
  const [loadingContext, setLoadingContext] = useState(true)
  const [tries, setTries] = useState(0)
  const [failed, setFailed] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [errorText, setErrorText] = useState('')

  const canStart = Boolean(context?.eligible) && !loadingContext && !verifying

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
        Taro.showToast({ title: '刷脸成功', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 800)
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
      style={{ backgroundColor: '#0B1730', padding: '40rpx' }}
    >
      <View className="flex-1 flex flex-col items-center" style={{ paddingTop: '48rpx' }}>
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
          {/* 人脸图标占位 */}
          <Text style={{ fontSize: '180rpx', color: 'rgba(255,255,255,0.85)' }}>👤</Text>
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
                  L3 刷脸认证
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
              <Text style={{ fontSize: '60rpx' }}>⚠️</Text>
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

        {!failed && (
          <View style={{ width: '100%', marginTop: '56rpx' }}>
            <View
              style={{
                padding: '28rpx',
                borderRadius: '16rpx',
                backgroundColor: 'rgba(255,255,255,0.1)',
              }}
            >
              <Text style={{ fontSize: '24rpx', color: 'rgba(255,255,255,0.55)', display: 'block' }}>
                已登记姓名
              </Text>
              <Text style={{ marginTop: '10rpx', fontSize: '32rpx', color: '#FFFFFF', display: 'block' }}>
                {loadingContext ? '读取中...' : context?.maskedRealName || '--'}
              </Text>
              <Text
                style={{
                  marginTop: '26rpx',
                  fontSize: '24rpx',
                  color: 'rgba(255,255,255,0.55)',
                  display: 'block'
                }}
              >
                已登记身份证
              </Text>
              <Text style={{ marginTop: '10rpx', fontSize: '32rpx', color: '#FFFFFF', display: 'block' }}>
                {loadingContext ? '读取中...' : context?.maskedIdCardNumber || '--'}
              </Text>
            </View>
            <Text
              style={{
                display: 'block',
                marginTop: '18rpx',
                fontSize: '22rpx',
                color: 'rgba(255,255,255,0.45)',
                lineHeight: 1.6
              }}
            >
              页面不支持手工填写或修改实名信息；如登记信息有误，请联系居委会更正后再核身。
            </Text>
            {errorText && !context?.eligible && (
              <Text
                style={{
                  display: 'block',
                  marginTop: '18rpx',
                  fontSize: '24rpx',
                  color: '#F5B04C',
                  lineHeight: 1.6
                }}
              >
                {errorText}
              </Text>
            )}
            <Text
              style={{
                display: 'block',
                marginTop: '18rpx',
                fontSize: '22rpx',
                color: 'rgba(255,255,255,0.45)',
                lineHeight: 1.6
              }}
            >
              实名信息仅用于本次微信实名刷脸核身，不由前端上传人脸图片或视频。
            </Text>
          </View>
        )}
      </View>

      <View style={{ paddingBottom: '40rpx' }}>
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
              onClick={() => Taro.navigateBack()}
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
