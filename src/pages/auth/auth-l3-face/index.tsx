import { View, Text, Button, Camera } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import {
  isTestFaceAuthMode,
  loadFaceAuthContext,
  submitFaceAuth,
  type FaceAuthContext
} from '@/lib/face-auth'
import { loadSession, saveSession } from '@/lib/auth'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

/**
 * L3 刷脸认证页——对齐 shennong 设计稿 AuthL3Face.tsx。
 *
 * 布局：
 * 正式环境由微信原生核身 UI 承担活体检测；开发、体验环境可用前置摄像头验证
 * 采集与服务端测试回执链路，但不会提升认证等级。
 */
export default function AuthL3Face() {
  const router = useRouter()
  const [context, setContext] = useState<FaceAuthContext | null>(null)
  const [loadingContext, setLoadingContext] = useState(true)
  const [tries, setTries] = useState(0)
  const [failed, setFailed] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [cameraReady, setCameraReady] = useState(false)
  const [testCaptureComplete, setTestCaptureComplete] = useState(false)

  const testMode = isTestFaceAuthMode()
  const canStart = Boolean(context?.eligible) && !loadingContext && !verifying && !testCaptureComplete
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
      if (testMode && !cameraReady) {
        await requestFrontCamera()
        return
      }
      if (testMode) {
        await captureTestPhoto()
      }
      const result = await submitFaceAuth(context)
      if (result.testOnly) {
        setTestCaptureComplete(true)
        setErrorText(result.message || '已记录测试摄像头采集，未升级 L3 认证')
        return
      }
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
        setErrorText(result.message || '刷脸核身未通过')
      }
    } catch (e) {
      setFailed(true)
      setErrorText(e instanceof Error ? e.message : '刷脸核身失败，请重试')
    } finally {
      setVerifying(false)
    }
  }

  /** 仅在用户点击后申请前置摄像头权限，避免进入页面即触发系统授权框。 */
  async function requestFrontCamera() {
    try {
      await Taro.authorize({ scope: 'scope.camera' })
    } catch {
      const setting = await Taro.openSetting()
      if (!setting.authSetting['scope.camera']) {
        throw new Error('未获得摄像头权限，请在设置中允许使用摄像头后重试')
      }
    }
    setCameraReady(true)
  }

  /**
   * 临时照片只在微信客户端用于确认摄像头可用；不读取、不上传，也不写入业务数据。
   */
  async function captureTestPhoto() {
    await new Promise<void>((resolve, reject) => {
      Taro.createCameraContext().takePhoto({
        quality: 'low',
        success: () => resolve(),
        fail: (error) => reject(new Error(error.errMsg || '摄像头拍照失败，请重试'))
      })
    })
  }

  function retry() {
    setTries((t) => t + 1)
    setFailed(false)
    setErrorText('')
    setVerifying(false)
    if (testMode) setCameraReady(false)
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
        {testMode && cameraReady && !testCaptureComplete && !failed ? (
          <View
            className="relative overflow-hidden"
            style={{
              width: '460rpx',
              height: '560rpx',
              borderRadius: '28rpx',
              border: `6rpx solid ${failed ? '#D14343' : successColor}`,
              backgroundColor: '#122646'
            }}
          >
            <Camera
              devicePosition="front"
              flash="off"
              onError={() => {
                setFailed(true)
                setErrorText('摄像头启动失败，请检查微信摄像头权限后重试')
              }}
              style={{ width: '100%', height: '100%' }}
            />
            <View
              className="absolute flex items-center justify-center"
              style={{ inset: 0, border: '2rpx solid rgba(255,255,255,0.8)', borderRadius: '24rpx' }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: '24rpx', textShadow: '0 2rpx 8rpx #0B1730' }}>
                请正视前置摄像头
              </Text>
            </View>
          </View>
        ) : (
          <View
            className="relative flex items-center justify-center"
            style={{
              width: '460rpx',
              height: '460rpx',
              borderRadius: '999rpx',
              background: testCaptureComplete
                ? 'radial-gradient(circle at 50% 40%, #1A5B45, #0B1730)'
                : 'radial-gradient(circle at 50% 40%, #1B3A6B, #0B1730)',
              border: `6rpx solid ${failed ? '#D14343' : testCaptureComplete ? successColor : 'rgba(255,255,255,0.25)'}`
            }}
          >
            <MiniIcon
              name={testCaptureComplete ? 'check' : 'face'}
              size={testCaptureComplete ? 132 : 180}
              color="rgba(255,255,255,0.85)"
              stroke={3}
            />
          </View>
        )}

        {/* 步骤文字 */}
        {testCaptureComplete ? (
          <View style={{ marginTop: '80rpx', textAlign: 'center' }}>
            <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
              测试采集已完成
            </Text>
            <Text style={{ fontSize: '26rpx', color: 'rgba(255,255,255,0.7)', marginTop: '16rpx', display: 'block', lineHeight: 1.6 }}>
              已生成测试回执，认证等级保持不变，不能用于重大事项表决
            </Text>
          </View>
        ) : !failed ? (
          <View style={{ marginTop: '80rpx', textAlign: 'center' }}>
            {!verifying ? (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  {testMode ? (cameraReady ? '测试摄像头采集' : '打开前置摄像头') : '开始微信刷脸核身'}
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  {testMode
                    ? '仅验证拍照与测试回执链路，不进行活体核验，也不会升级 L3'
                    : '将使用已登记实名信息调用微信原生刷脸核身'}
                </Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  {testMode ? '正在提交测试回执' : '核验中'}
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  {testMode ? '不会上传或保存本次拍摄的照片' : '请按微信刷脸页面提示完成动作'}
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
              {testMode ? '测试摄像头采集未完成' : '活体检测未通过'}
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
              {testMode
                ? errorText || '请确认摄像头权限和网络连接后重试。'
                : remaining >= 0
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
        {testCaptureComplete ? (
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
            返回认证页
          </Button>
        ) : failed ? (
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
              {testMode ? '重新打开摄像头' : `重新刷脸（剩 ${remaining + 1} 次）`}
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
              ? testMode
                ? cameraReady
                  ? '拍照并提交测试'
                  : '打开前置摄像头'
                : '开始微信刷脸认证'
              : '暂不能发起刷脸'}
          </Button>
        )}
      </View>
    </View>
  )
}
