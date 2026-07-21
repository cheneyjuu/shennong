// 关联业务：调用真实身份证 OCR 与实名认证接口，避免将固定测试身份写入当前业主会话。
import { View, Text, Input, Button, ScrollView } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useState } from 'react'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'
import useStore from '@/lib/store'
import { loadSession, recognizeIdCard, verifyRealName } from '@/lib/auth'

/**
 * L2 实名认证页——对齐 shennong 设计稿 AuthL2.tsx。
 *
 * 布局：
 * 1. 顶部提示「信息经国密加密存储，仅用于业主身份核验」
 * 2. 身份证 OCR 拍照区（虚线蓝框，扫描成功后变绿）
 * 3. 姓名 + 身份证号输入卡片
 * 4. 底部「提交实名认证」按钮（绿色）
 *
 */
export default function AuthL2() {
  const router = useRouter()
  const returnTo = router.params.return ? decodeURIComponent(router.params.return) : ''
  const [name, setName] = useState('')
  const [idno, setIdno] = useState('')
  const [scanned, setScanned] = useState(false)
  const [recognizing, setRecognizing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const setSession = useStore((state) => state.setSession)
  const ok = name.trim().length >= 2 && idno.trim().length >= 15 && idno.trim().length <= 18

  async function scanIdCard() {
    if (recognizing) return
    try {
      const picked = await Taro.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['camera', 'album']
      })
      const path = picked.tempFilePaths[0]
      if (!path) return
      setRecognizing(true)
      const imageBase64 = Taro.getFileSystemManager().readFileSync(path, 'base64') as string
      const result = await recognizeIdCard(imageBase64)
      if (!result.recognized || !result.realName || !result.idCardNumber) {
        Taro.showToast({ title: result.reason || '未识别出有效证件信息', icon: 'none' })
        return
      }
      setName(result.realName)
      setIdno(result.idCardNumber)
      setScanned(true)
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '身份证识别失败', icon: 'none' })
    } finally {
      setRecognizing(false)
    }
  }

  async function submit() {
    if (!ok || submitting) return
    setSubmitting(true)
    try {
      const user = await verifyRealName(name.trim(), idno.trim())
      const session = loadSession()
      if (session) setSession({ ...session, user })
      const returnParam = returnTo ? `&return=${encodeURIComponent(returnTo)}` : ''
      Taro.redirectTo({ url: `/pages/auth/auth-result/index?state=success${returnParam}` })
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '认证失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="L2 实名认证" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '0 32rpx 48rpx' }}>
          <View
            className="flex items-center"
            style={{ gap: '12rpx', padding: '28rpx 8rpx 0' }}
          >
            <MiniIcon name="shield" size={30} color="#2E9E5B" />
            <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>
              信息经国密加密存储，仅用于业主身份核验
            </Text>
          </View>

          <View
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text
              style={{
                fontSize: '28rpx',
                fontWeight: 600,
                color: '#1A2230',
                marginBottom: '24rpx',
                display: 'block'
              }}
            >
              身份证人像面
            </Text>
            <View
              onClick={scanIdCard}
              className="flex flex-col items-center justify-center"
              style={{
                height: '336rpx',
                borderRadius: '24rpx',
                border: scanned ? '3rpx solid #2E9E5B' : '3rpx dashed #D9E6F8',
                backgroundColor: scanned ? '#E6F4EC' : '#EAF1FB'
              }}
            >
              {scanned ? (
                <>
                  <View
                    className="flex items-center justify-center"
                    style={{
                      width: '96rpx',
                      height: '96rpx',
                      borderRadius: '999rpx',
                      backgroundColor: '#2E9E5B'
                    }}
                  >
                    <MiniIcon name="check" size={58} color="#FFFFFF" stroke={5} />
                  </View>
                  <Text
                    style={{
                      fontSize: '26rpx',
                      color: '#2E9E5B',
                      marginTop: '20rpx',
                      fontWeight: 600
                    }}
                  >
                    识别成功，信息已自动填充
                  </Text>
                </>
              ) : (
                <>
                  <MiniIcon name="id-card" size={80} color="#1B4F9C" />
                  <Text
                    style={{
                      fontSize: '28rpx',
                      color: '#1B4F9C',
                      marginTop: '20rpx',
                      fontWeight: 600
                    }}
                  >
                    {recognizing ? '识别中...' : '点击拍摄 / 上传身份证'}
                  </Text>
                  <View className="flex items-center" style={{ gap: '6rpx', marginTop: '8rpx' }}>
                    <MiniIcon name="camera" size={24} color="#5A6677" stroke={2} />
                    <Text style={{ fontSize: '22rpx', color: '#5A6677' }}>自动 OCR 识别</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          <View
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text style={{ fontSize: '26rpx', color: '#5A6677', display: 'block' }}>真实姓名</Text>
            <Input
              placeholder="请输入姓名"
              value={name}
              onInput={(e) => setName(e.detail.value)}
              style={{
                marginTop: '16rpx',
                height: '96rpx',
                borderRadius: '16rpx',
                backgroundColor: '#F4F6FA',
                padding: '0 28rpx',
                fontSize: '32rpx'
              }}
            />
            <Text
              style={{
                fontSize: '26rpx',
                color: '#5A6677',
                display: 'block',
                marginTop: '32rpx'
              }}
            >
              身份证号
            </Text>
            <Input
              placeholder="请输入 18 位身份证号"
              value={idno}
              onInput={(e) => setIdno(e.detail.value)}
              style={{
                marginTop: '16rpx',
                height: '96rpx',
                borderRadius: '16rpx',
                backgroundColor: '#F4F6FA',
                padding: '0 28rpx',
                fontSize: '32rpx'
              }}
            />
          </View>

            <Button
            disabled={!ok || submitting}
            onClick={submit}
            style={{
              marginTop: '48rpx',
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: '#2E9E5B',
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 600,
              lineHeight: '96rpx',
              opacity: ok && !submitting ? 1 : 0.4
            }}
          >
            {submitting ? '提交中...' : '提交实名认证'}
          </Button>
          <Text
            className="text-center"
            style={{
              display: 'block',
              fontSize: '22rpx',
              color: '#8A93A2',
              marginTop: '24rpx',
              lineHeight: 1.6
            }}
          >
            提交即表示同意将上述信息与公安实名库进行一致性核验
          </Text>
        </View>
      </ScrollView>
    </View>
  )
}
