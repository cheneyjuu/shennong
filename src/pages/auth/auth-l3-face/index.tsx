import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import { submitFaceAuth } from '@/lib/face-auth'

const ACTIONS = ['请眨眨眼', '请张张嘴', '请缓慢摇头']

/**
 * L3 刷脸认证页——对齐 shennong 设计稿 AuthL3Face.tsx。
 *
 * 布局：
 * 1. 深色背景 #0B1730（独立于其他页的浅色背景）
 * 2. 圆形人脸框（230×230，渐变蓝底）+ 进度环（活体动作完成后显示）
 * 3. 步骤指示文字 + 3 个动作进度点
 * 4. 失败态：红色警告 + 剩余次数 + 重试按钮
 * 5. 成功后 navigateBack 回上一页
 *
 * MVP 走 mock（lib/face-auth USE_MOCK=true）：1.2s 自动通过，跳过真实活体检测。
 */
export default function AuthL3Face() {
  const router = useRouter()
  const [step, setStep] = useState(0) // 0..2 actions, 3+ = scanning
  const [progress, setProgress] = useState(0)
  const [tries, setTries] = useState(0)
  const [failed, setFailed] = useState(false)
  const [verifying, setVerifying] = useState(false)

  // 自动推进活体动作演示（每动作 1.3s）
  useEffect(() => {
    if (failed) return
    if (step < ACTIONS.length) {
      const t = setTimeout(() => setStep((s) => s + 1), 1300)
      return () => clearTimeout(t)
    }
    // 进入扫描阶段，调后端 mock
    if (!verifying) {
      setVerifying(true)
      const iv = setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            clearInterval(iv)
            // 完成 → 调后端
            void finish()
            return 100
          }
          return p + 8
        })
      }, 80)
      return () => clearInterval(iv)
    }
  }, [step, failed])

  async function finish() {
    try {
      const result = await submitFaceAuth({ imageBase64: 'mock-base64' })
      if (result.verified) {
        Taro.showToast({ title: '刷脸成功', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 800)
      } else {
        setFailed(true)
      }
    } catch (e) {
      setFailed(true)
    }
  }

  function retry() {
    setTries((t) => t + 1)
    setFailed(false)
    setStep(0)
    setProgress(0)
    setVerifying(false)
  }

  const remaining = 3 - tries - 1
  const scanning = step >= ACTIONS.length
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
                : scanning && progress >= 100
                ? successColor
                : 'rgba(255,255,255,0.25)'
            }`
          }}
        >
          {/* 人脸图标占位 */}
          <Text style={{ fontSize: '180rpx', color: 'rgba(255,255,255,0.85)' }}>👤</Text>
          {/* 进度环（扫描时） */}
          {scanning && !failed && (
            <View
              className="absolute"
              style={{
                top: '-6rpx',
                left: '-6rpx',
                right: '-6rpx',
                bottom: '-6rpx',
                borderRadius: '999rpx',
                background: `conic-gradient(${successColor} ${progress * 3.6}deg, transparent 0)`,
                mask: 'radial-gradient(transparent 70%, black 72%)',
                WebkitMask: 'radial-gradient(transparent 70%, black 72%)'
              }}
            />
          )}
        </View>

        {/* 步骤文字 */}
        {!failed ? (
          <View style={{ marginTop: '80rpx', textAlign: 'center' }}>
            {!scanning ? (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  {ACTIONS[step]}
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  请将面部置于圆框内，光线充足
                </Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: '44rpx', fontWeight: 700, color: '#FFFFFF', display: 'block' }}>
                  核验中 {progress}%
                </Text>
                <Text
                  style={{
                    fontSize: '26rpx',
                    color: 'rgba(255,255,255,0.6)',
                    marginTop: '16rpx',
                    display: 'block'
                  }}
                >
                  正在与公安人脸库比对，请勿移动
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
                ? `未检测到有效活体动作，请在光线充足处重试。剩余 ${remaining + 1} 次机会。`
                : '已连续失败 3 次，请稍后再试或联系业委会人工核验。'}
            </Text>
          </View>
        )}

        {/* 动作进度点 */}
        {!failed && !scanning && (
          <View className="flex" style={{ gap: '24rpx', marginTop: '56rpx' }}>
            {ACTIONS.map((_, i) => (
              <View
                key={i}
                className="flex items-center justify-center"
                style={{
                  width: '60rpx',
                  height: '60rpx',
                  borderRadius: '999rpx',
                  backgroundColor: i < step ? successColor : 'rgba(255,255,255,0.12)'
                }}
              >
                {i < step ? (
                  <Text style={{ color: '#FFFFFF', fontSize: '28rpx', fontWeight: 700 }}>✓</Text>
                ) : (
                  <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: '26rpx' }}>{i + 1}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* 演示提示（仅 mock 阶段） */}
        {!failed && !scanning && (
          <Text
            style={{
              marginTop: '80rpx',
              fontSize: '24rpx',
              color: 'rgba(255,255,255,0.4)'
            }}
            onClick={() => setFailed(true)}
          >
            （演示：模拟一次活体检测失败）
          </Text>
        )}
      </View>

      {/* 失败重试按钮 */}
      {failed && (
        <View style={{ paddingBottom: '40rpx' }}>
          {remaining >= 0 ? (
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
          )}
        </View>
      )}
    </View>
  )
}
