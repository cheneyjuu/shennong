/**
 * 关联业务：业主端手机号登录与首次注册。
 * 登录页只收集进入社区服务所必需的手机号、验证码和协议确认，后续房产绑定与表决资格仍由后端身份核验决定。
 */
import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { loginByPhone, resolveDefaultPage } from '@/lib/auth'
import { ApiError } from '@/lib/api'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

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
    const timer = setInterval(() => {
      setCountdown((current) => {
        if (current <= 1) {
          clearInterval(timer)
          return 0
        }
        return current - 1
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
    } catch (error) {
      const message = error instanceof ApiError ? error.message : '登录失败'
      Taro.showToast({ title: message, icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="login-screen">
      <MockStatusBar />

      <View className="login-content">
        <View className="login-brand-row login-animate login-brand-enter">
          <View className="login-brand-mark">
            <MiniIcon name="shield" size={58} color="#FFFFFF" stroke={3} />
          </View>
          <View className="login-brand-copy">
            <Text className="login-brand-name">盘古 · 业主自治</Text>
            <Text className="login-brand-caption">社区共同事务服务</Text>
          </View>
        </View>

        <View className="login-intro login-animate login-intro-enter">
          <Text className="login-title">欢迎回来</Text>
          <Text className="login-subtitle">用手机号进入你所在的小区服务</Text>
        </View>

        <View className="login-trust-strip login-animate login-trust-enter">
          <View className="login-trust-item">
            <MiniIcon name="shield" size={30} color="#245BA6" stroke={2.8} />
            <Text>身份核验</Text>
          </View>
          <View className="login-trust-divider" />
          <View className="login-trust-item">
            <MiniIcon name="vote" size={30} color="#245BA6" stroke={2.8} />
            <Text>有序参与</Text>
          </View>
          <View className="login-trust-divider" />
          <View className="login-trust-item">
            <MiniIcon name="lock" size={30} color="#245BA6" stroke={2.8} />
            <Text>过程留痕</Text>
          </View>
        </View>

        <View className="login-form login-animate login-form-enter">
          <Text className="login-section-label">手机号登录</Text>

          <View className="login-field">
            <Text className="login-field-label">手机号</Text>
            <View className="login-input-shell">
              <MiniIcon name="phone" size={34} color="#6F7D91" stroke={2.6} />
              <Input
                className="login-input"
                type="number"
                maxlength={11}
                placeholder="请输入手机号"
                value={phone}
                onInput={(event) => setPhone(event.detail.value)}
              />
            </View>
          </View>

          <View className="login-field">
            <Text className="login-field-label">短信验证码</Text>
            <View className="login-code-row">
              <View className="login-input-shell login-code-shell">
                <MiniIcon name="lock" size={32} color="#6F7D91" stroke={2.6} />
                <Input
                  className="login-input"
                  type="number"
                  maxlength={6}
                  placeholder="6 位验证码"
                  value={smsCode}
                  onInput={(event) => setSmsCode(event.detail.value)}
                />
              </View>
              <Button className="login-code-button motion-press" disabled={countdown > 0} onClick={sendSms}>
                {countdown > 0 ? `${countdown}s 后重试` : '获取验证码'}
              </Button>
            </View>
          </View>

          <Text className="login-security-note">首次使用将创建基础身份，绑定房产后可参与相应社区服务。</Text>

          <View className="login-agreement">
            <View
              className={`login-check${agreed ? ' is-checked' : ''}`}
              onClick={() => setAgreed((current) => !current)}
            >
              {agreed && <MiniIcon name="check" size={22} color="#FFFFFF" stroke={4} />}
            </View>
            <Text className="login-agreement-copy">
              我已阅读并同意
              <Text className="login-policy-link" onClick={() => setShowPolicy(true)}>
                《用户协议》
              </Text>
              与
              <Text className="login-policy-link" onClick={() => setShowPolicy(true)}>
                《隐私政策》
              </Text>
            </Text>
          </View>

          <Button
            className="login-submit motion-press"
            loading={loading}
            disabled={!canLogin}
            onClick={submit}
            style={{ opacity: canLogin ? 1 : 0.42 }}
          >
            登录 / 注册
          </Button>
          <Text className="login-footer-note">登录后将按已核验的身份与房产范围为你提供服务</Text>
        </View>
      </View>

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
            onClick={(event) => event.stopPropagation?.()}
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
