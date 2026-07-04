import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { loginByPhone, resolveDefaultPage } from '@/lib/auth'
import { ApiError } from '@/lib/api'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

/**
 * 业主端登录页——对齐 shennong 设计稿 Login.tsx。
 *
 * 设计要点：
 * - 顶部蓝色盾牌图标（64×64 圆角 18px）+ 主标题「盘古 · 业主自治」+ 副标题
 * - 浅灰底色输入框 #F4F6FA，无边框；高 50px = 100rpx
 * - 验证码按钮浅蓝底 #E8F0FB，宽 116px = 232rpx
 * - 圆形复选框 + 协议链接 + 协议弹层 Sheet
 * - 登录按钮必须勾协议才可点
 * - 底部提示「未注册手机号验证后将自动创建账号（L1）」
 */
export default function Login() {
  const setSession = useStore((s) => s.setSession)
  const [phone, setPhone] = useState('')
  const [smsCode, setSmsCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [agreed, setAgreed] = useState(false)
  const [showPolicy, setShowPolicy] = useState(false)

  const canLogin = /^1\d{10}$/.test(phone) && smsCode.length >= 4 && agreed

  function sendSms() {
    if (!/^1\d{10}$/.test(phone)) {
      Taro.showToast({ title: '请输入正确手机号', icon: 'none' })
      return
    }
    Taro.showToast({ title: '验证码已发送', icon: 'none' })
    setCountdown(60)
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(t)
          return 0
        }
        return c - 1
      })
    }, 1000)
  }

  async function submit() {
    if (!canLogin) return
    setLoading(true)
    try {
      const session = await loginByPhone(phone, smsCode)
      setSession(session)
      const target = resolveDefaultPage(session.user)
      if (!target) {
        Taro.showModal({
          title: '不能在小程序内登录',
          content: '当前账号类型仅支持 PC 管理台，请使用浏览器访问 yaochi 管理后台。',
          showCancel: false
        })
        return
      }
      Taro.reLaunch({ url: target })
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '登录失败'
      Taro.showToast({ title: msg, icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="min-h-screen bg-white">
      <MockStatusBar />
      <View style={{ padding: '80rpx 56rpx 0' }}>
        {/* 盾牌图标 */}
        <View
          className="flex items-center justify-center"
          style={{
            width: '128rpx',
            height: '128rpx',
            borderRadius: '36rpx',
            backgroundColor: '#1B4F9C',
            marginBottom: '40rpx'
          }}
        >
          <MiniIcon name="shield" size={70} color="#FFFFFF" stroke={4} />
        </View>

        {/* 主标题 */}
        <Text style={{ fontSize: '52rpx', fontWeight: 700, color: '#2C3440', display: 'block' }}>
          盘古 · 业主自治
        </Text>
        <Text style={{ fontSize: '28rpx', color: '#97A3B5', marginTop: '16rpx', display: 'block' }}>
          手机号登录 / 注册，让业主的声音真正算数
        </Text>

        {/* 表单 */}
        <View style={{ marginTop: '80rpx' }}>
          <Text style={{ fontSize: '26rpx', color: '#5A6677', display: 'block' }}>手机号</Text>
          <Input
            type="number"
            maxlength={11}
            placeholder="请输入手机号"
            value={phone}
            onInput={(e) => setPhone(e.detail.value)}
            style={{
              marginTop: '16rpx',
              height: '100rpx',
              borderRadius: '16rpx',
              backgroundColor: '#F4F6FA',
              padding: '0 32rpx',
              fontSize: '32rpx'
            }}
          />

          <Text style={{ fontSize: '26rpx', color: '#5A6677', display: 'block', marginTop: '36rpx' }}>
            短信验证码
          </Text>
          <View className="flex items-center" style={{ gap: '16rpx', marginTop: '16rpx' }}>
            <Input
              className="flex-1"
              type="number"
              maxlength={6}
              placeholder="6 位验证码"
              value={smsCode}
              onInput={(e) => setSmsCode(e.detail.value)}
              style={{
                height: '100rpx',
                borderRadius: '16rpx',
                backgroundColor: '#F4F6FA',
                padding: '0 32rpx',
                fontSize: '32rpx'
              }}
            />
            <Button
              disabled={countdown > 0}
              onClick={sendSms}
              style={{
                width: '232rpx',
                height: '100rpx',
                borderRadius: '16rpx',
                backgroundColor: '#E8F0FB',
                color: countdown > 0 ? '#97A3B5' : '#1B4F9C',
                fontSize: '28rpx',
                fontWeight: 600,
                lineHeight: '100rpx',
                padding: 0,
                margin: 0
              }}
            >
              {countdown > 0 ? `${countdown}s` : '获取验证码'}
            </Button>
          </View>
        </View>

        {/* 协议勾选 */}
        <View className="flex items-start" style={{ marginTop: '48rpx', gap: '16rpx' }}>
          <View
            onClick={() => setAgreed(!agreed)}
            className="flex items-center justify-center shrink-0"
            style={{
              width: '36rpx',
              height: '36rpx',
              borderRadius: '999rpx',
              backgroundColor: agreed ? '#1B4F9C' : 'transparent',
              border: agreed ? 'none' : '3rpx solid #97A3B5',
              marginTop: '4rpx'
            }}
          >
            {agreed && <MiniIcon name="check" size={24} color="#FFFFFF" stroke={4} />}
          </View>
          <Text style={{ fontSize: '24rpx', color: '#5A6677', lineHeight: 1.6, flex: 1 }}>
            我已阅读并同意
            <Text style={{ color: '#1B4F9C' }} onClick={() => setShowPolicy(true)}>
              《用户协议》
            </Text>
            与
            <Text style={{ color: '#1B4F9C' }} onClick={() => setShowPolicy(true)}>
              《隐私政策》
            </Text>
            ，授权将身份信息用于业主身份核验。
          </Text>
        </View>

        {/* 登录按钮 */}
        <Button
          loading={loading}
          disabled={!canLogin}
          onClick={submit}
          style={{
            marginTop: '48rpx',
            height: '100rpx',
            borderRadius: '16rpx',
            backgroundColor: '#1B4F9C',
            color: '#FFFFFF',
            fontSize: '32rpx',
            fontWeight: 600,
            lineHeight: '100rpx',
            opacity: canLogin ? 1 : 0.4
          }}
        >
          登录 / 注册
        </Button>

        {/* 底部提示 */}
        <Text
          className="block text-center"
          style={{ fontSize: '24rpx', color: '#97A3B5', marginTop: '32rpx' }}
        >
          未注册手机号验证后将自动创建账号（L1）
        </Text>
      </View>

      {/* 协议弹层 Sheet */}
      {showPolicy && (
        <View
          className="fixed inset-0 z-50 flex items-end"
          style={{ backgroundColor: 'rgba(15,25,45,0.45)' }}
          onClick={() => setShowPolicy(false)}
        >
          <View
            className="w-full bg-white"
            style={{
              borderTopLeftRadius: '40rpx',
              borderTopRightRadius: '40rpx',
              maxHeight: '76vh'
            }}
            onClick={(e) => e.stopPropagation?.()}
            catchMove
          >
            <View
              className="text-center"
              style={{ padding: '36rpx 0 24rpx', fontSize: '34rpx', fontWeight: 600 }}
            >
              <Text>用户协议与隐私政策</Text>
            </View>
            <View
              style={{
                padding: '0 48rpx',
                fontSize: '26rpx',
                color: '#5A6677',
                lineHeight: 1.8,
                maxHeight: '50vh',
                overflowY: 'auto'
              }}
            >
              <Text style={{ fontWeight: 600, color: '#2C3440', display: 'block' }}>
                一、信息收集与使用
              </Text>
              <Text style={{ display: 'block' }}>
                本平台为业主自治服务，将收集您的手机号、姓名、身份证号及人脸信息，仅用于业主身份核验、议事投票资格确认与法定结算，不用于任何商业用途。
              </Text>
              <Text
                style={{ fontWeight: 600, color: '#2C3440', display: 'block', marginTop: '24rpx' }}
              >
                二、投票数据存证
              </Text>
              <Text style={{ display: 'block' }}>
                您的每一次投票将经加密后上链存证，用于事后司法核验。投票内容对其他业主匿名，仅法定核算需要时由有权机关核验。
              </Text>
              <Text
                style={{ fontWeight: 600, color: '#2C3440', display: 'block', marginTop: '24rpx' }}
              >
                三、信息安全
              </Text>
              <Text style={{ display: 'block' }}>
                平台采用国密算法对敏感信息加密存储，您有权随时查询、更正及注销账号。
              </Text>
            </View>
            <View style={{ padding: '40rpx' }}>
              <Button
                onClick={() => {
                  setAgreed(true)
                  setShowPolicy(false)
                }}
                style={{
                  height: '100rpx',
                  borderRadius: '16rpx',
                  backgroundColor: '#1B4F9C',
                  color: '#FFFFFF',
                  fontSize: '32rpx',
                  fontWeight: 600,
                  lineHeight: '100rpx'
                }}
              >
                同意并继续
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
