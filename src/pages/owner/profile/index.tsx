// 关联业务：业主从“我的”按需登录；开发体验版手工模拟取号，正式版使用微信手机号授权，展示资料不替代身份核验。
import { Button, Image, Input, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useState } from 'react'
import env from '@/config/env'
import useStore from '@/lib/store'
import { ApiError } from '@/lib/api'
import { listMyRepairs } from '@/lib/repair'
import { listMyPropertyPortfolio } from '@/lib/owner-properties'
import {
  loginByWechatPhone,
  loginByPhone,
  resolveDefaultPage,
  type Session,
  type UserInfo,
  updateWechatProfile
} from '@/lib/auth'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import OwnerTabPageHeader from '@/components/common/OwnerTabPageHeader'

const AUTH_LEVEL_META: Record<number, { color: string; bg: string; label: string }> = {
  3: { color: '#1B4F9C', bg: '#EAF1FB', label: 'L3 刷脸' },
  2: { color: '#2E9E5B', bg: '#E6F4EC', label: 'L2 实名' },
  1: { color: '#8A93A2', bg: '#F1F3F7', label: 'L1 注册' }
}

const PROFILE_IDENTITY_BACKGROUND = 'linear-gradient(135deg, #123A6D 0%, #1B4F9C 58%, #2669AE 100%)'
const PROFILE_IDENTITY_GRID = 'linear-gradient(rgba(255,255,255,0.32) 1rpx, transparent 1rpx), linear-gradient(90deg, rgba(255,255,255,0.25) 1rpx, transparent 1rpx)'

interface ProfileRow {
  icon: MiniIconName
  label: string
  sub?: string
  badge?: number
  color?: string
  soft?: string
  onClick: () => void
}

/** 仅用于显示，不从产权名册或手机号反向虚构用户姓名。 */
function displayNameOf(user: UserInfo): string {
  return user.wechat_nickname?.trim() || user.display_name?.trim() || '微信用户'
}

function avatarTextOf(displayName: string): string {
  return displayName.slice(0, 1) || '我'
}

function profileToast(error: unknown, fallback: string) {
  const title = error instanceof ApiError || error instanceof Error ? error.message : fallback
  Taro.showToast({ title, icon: 'none' })
}

/**
 * 微信手机号组件授权失败时只根据平台错误语义提示下一步，不记录授权码或手机号。
 *
 * 关联业务：正式环境以微信一次性授权码作为手机号登录入口；体验环境的手工取号模拟走独立构建配置，
 * 不进入本函数，也不能据此形成房产、实名或表决资格。
 */
function wechatPhoneAuthorizationFailureMessage(errno?: number, errMsg?: string): string {
  const reason = errMsg?.trim().toLowerCase() ?? ''
  if (errno === 112 || reason.includes('api scope') || reason.includes('api banned')) {
    return '小程序隐私保护指引尚未声明手机号用途，请联系管理员'
  }
  if (errno === 1400001 || reason.includes('no quota')) {
    return '手机号验证额度已用完，请联系管理员补充额度'
  }
  if (errno === 104 || reason.includes('privacy')) {
    return '请先同意微信隐私保护指引，再授权手机号'
  }
  if (errno === 103 || reason.includes('auth deny') || reason.includes('user deny') || reason.includes('cancel')) {
    return '您已取消微信手机号授权，可重新发起授权'
  }
  if (reason.includes('no permission') || reason.includes('not support') || reason.includes('not certified')) {
    return '当前小程序尚未开通手机号验证能力，请联系管理员'
  }
  if (typeof errno === 'number') {
    return `微信手机号授权失败（错误码 ${errno}），请联系管理员`
  }
  return '未获取到微信手机号授权，请重试'
}

type WechatPhoneAuthorizationEvent = {
  detail?: {
    code?: string
    errMsg?: string
    errno?: number
  }
}

/**
 * 关联业务：业主授权手机号或头像时，暂时隐藏自定义 TabBar，保证底部确认按钮完整可点击。
 */
function useOwnerModalTabBarVisibility(modalVisible: boolean) {
  const setOwnerModalVisible = useStore((state) => state.setOwnerModalVisible)

  useEffect(() => {
    setOwnerModalVisible(modalVisible)
    return () => {
      setOwnerModalVisible(false)
    }
  }, [modalVisible, setOwnerModalVisible])
}

/** 用户独立确认授权微信头像、昵称的底部面板，不能与手机号授权合并为默认同意。 */
function WechatProfileConsentSheet({
  visible,
  onSkip,
  onComplete
}: {
  visible: boolean
  onSkip: () => void
  onComplete: (session: Session) => void
}) {
  const [saving, setSaving] = useState(false)

  async function authorizeProfile() {
    setSaving(true)
    try {
      const profile = await Taro.getUserProfile({
        desc: '用于在个人中心展示您的微信头像和昵称'
      })
      const nickname = profile.userInfo?.nickName?.trim() || null
      const avatarUrl = profile.userInfo?.avatarUrl?.trim() || null
      if (!nickname && !avatarUrl) {
        throw new Error('未获取到微信头像或昵称')
      }
      const session = await updateWechatProfile(nickname, avatarUrl)
      onComplete(session)
    } catch (error) {
      profileToast(error, '未获取微信头像昵称，可稍后在“我的”补充')
    } finally {
      setSaving(false)
    }
  }

  // Tailwind scans raw TypeScript tokens as potential utility classes.
  // Keep this explicit Boolean comparison so WXSS stays valid for WeChat compilation.
  if (visible === false) return null

  return (
    <View
      onClick={onSkip}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(16, 27, 43, 0.48)'
      }}
    >
      <View
        onClick={(event) => event.stopPropagation()}
        style={{
          padding: '18rpx 32rpx calc(36rpx + env(safe-area-inset-bottom))',
          borderRadius: '28rpx 28rpx 0 0',
          backgroundColor: '#FFFFFF'
        }}
      >
        <View style={{ width: '72rpx', height: '8rpx', margin: '0 auto', borderRadius: '999rpx', backgroundColor: '#DDE3EC' }} />
        <View className="flex items-center" style={{ gap: '16rpx', marginTop: '28rpx' }}>
          <View
            className="flex items-center justify-center"
            style={{ width: '64rpx', height: '64rpx', borderRadius: '18rpx', backgroundColor: '#EAF1FB' }}
          >
            <MiniIcon name="user" size={34} color="#1B4F9C" />
          </View>
          <View className="flex-1">
            <Text style={{ display: 'block', color: '#1A2230', fontSize: '32rpx', fontWeight: 700 }}>添加微信头像和昵称</Text>
            <Text style={{ display: 'block', marginTop: '6rpx', color: '#5A6677', fontSize: '24rpx' }}>仅用于“我的”页面展示，可稍后再设置</Text>
          </View>
        </View>
        <Text style={{ display: 'block', marginTop: '28rpx', color: '#5A6677', fontSize: '25rpx', lineHeight: 1.65 }}>
          头像和昵称由您本次单独确认后才会保存，不用于实名认证、房产核验或表决资格判断。
        </Text>
        <Button
          disabled={saving}
          onClick={() => void authorizeProfile()}
          style={{
            height: '92rpx',
            marginTop: '30rpx',
            borderRadius: '14rpx',
            backgroundColor: '#1B4F9C',
            color: '#FFFFFF',
            fontSize: '30rpx',
            fontWeight: 700,
            lineHeight: '92rpx'
          }}
        >
          {saving ? '正在保存' : '授权微信头像和昵称'}
        </Button>
        <View
          onClick={onSkip}
          className="motion-press flex items-center justify-center"
          style={{ height: '76rpx', marginTop: '8rpx' }}
        >
          <Text style={{ color: '#5A6677', fontSize: '28rpx' }}>暂不授权</Text>
        </View>
      </View>
    </View>
  )
}

/** 未授权时的“我的”：只提供授权入口，不展示任何本人数据或空白占位业务记录。 */
function GuestOwnerProfile() {
  const manualPhoneAuthorization = env.PHONE_AUTH_MODE === 'manual-dev'
  const setSession = useStore((state) => state.setSession)
  const clearSessionState = useStore((state) => state.clearSessionState)
  const [phoneSheetVisible, setPhoneSheetVisible] = useState(true)
  const [profileSheetVisible, setProfileSheetVisible] = useState(false)
  const [noticeVisible, setNoticeVisible] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [phoneLoading, setPhoneLoading] = useState(false)
  const [manualPhone, setManualPhone] = useState('')
  const [privacyAuthorizationRequired, setPrivacyAuthorizationRequired] = useState(true)
  const [pendingSession, setPendingSession] = useState<Session | null>(null)

  useOwnerModalTabBarVisibility(phoneSheetVisible || profileSheetVisible || noticeVisible)

  useDidShow(() => {
    setPhoneSheetVisible(true)
  })

  useEffect(() => {
    const openAuthorization = () => setPhoneSheetVisible(true)
    Taro.eventCenter.on('owner:request-login', openAuthorization)
    return () => {
      Taro.eventCenter.off('owner:request-login', openAuthorization)
    }
  }, [])

  useEffect(() => {
    if (!phoneSheetVisible || manualPhoneAuthorization) return

    let active = true
    Taro.getPrivacySetting({
      success: (setting) => {
        if (active) setPrivacyAuthorizationRequired(setting.needAuthorization)
      },
      fail: () => {
        // 查询失败时保留耦合授权，由微信在用户点击后完成最终隐私校验。
        if (active) setPrivacyAuthorizationRequired(true)
      }
    })

    return () => {
      active = false
    }
  }, [phoneSheetVisible])

  function completeLogin(session: Session) {
    const destination = resolveDefaultPage(session.user)
    if (!destination) {
      clearSessionState()
      Taro.showToast({ title: '当前身份请使用管理端登录', icon: 'none' })
      void Taro.reLaunch({ url: '/pages/owner/home/index' })
      return
    }
    setSession(session)
    void Taro.reLaunch({ url: destination })
  }

  async function authorizePhone(phoneCode: string) {
    if (!agreed) {
      Taro.showToast({ title: '请先阅读并确认授权说明', icon: 'none' })
      return
    }
    setPhoneLoading(true)
    try {
      const wxLogin = await Taro.login()
      if (!wxLogin.code) {
        throw new Error('未获取到微信登录凭证，请重试')
      }
      const session = await loginByWechatPhone(wxLogin.code, phoneCode)
      setPendingSession(session)
      setPhoneSheetVisible(false)
      setProfileSheetVisible(true)
    } catch (error) {
      profileToast(error, '微信授权失败，请稍后再试')
    } finally {
      setPhoneLoading(false)
    }
  }

  /**
   * 微信认证完成前的体验版取号模拟。
   *
   * 仅 manual-dev 构建可进入；服务端仍校验开发环境短信码并负责账户创建，前端输入不能直接形成
   * 房产、实名或表决资格。正式构建不包含该交互入口。
   */
  async function authorizeDevelopmentPhone() {
    if (!agreed) {
      Taro.showToast({ title: '请先阅读并确认授权说明', icon: 'none' })
      return
    }
    const phone = manualPhone.trim()
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      Taro.showToast({ title: '请输入正确的手机号码', icon: 'none' })
      return
    }
    if (!env.MANUAL_PHONE_LOGIN_CODE) {
      Taro.showToast({ title: '开发测试登录未配置', icon: 'none' })
      return
    }

    setPhoneLoading(true)
    try {
      const session = await loginByPhone(phone, env.MANUAL_PHONE_LOGIN_CODE)
      setPhoneSheetVisible(false)
      completeLogin(session)
    } catch (error) {
      profileToast(error, '手机号登录失败，请稍后再试')
    } finally {
      setPhoneLoading(false)
    }
  }

  /**
   * `getPhoneNumber` 成功后才会携带一次性 code；没有 code 时不能请求后端，避免把“未授权”
   * 误判为“名册没有该手机号”或创建不可信账户。
   */
  function handleWechatPhoneAuthorization(event: WechatPhoneAuthorizationEvent) {
    const phoneCode = event.detail?.code?.trim()
    if (!phoneCode) {
      const errMsg = event.detail?.errMsg?.trim()
      const errno = event.detail?.errno
      Taro.showToast({ title: wechatPhoneAuthorizationFailureMessage(errno, errMsg), icon: 'none' })
      return
    }
    void authorizePhone(phoneCode)
  }

  /** 微信官方耦合按钮要求同时处理隐私同意回调，后续点击可直接进入手机号授权。 */
  function handleWechatPrivacyAuthorization() {
    // 保持本次耦合按钮不变，避免在手机号原生授权弹窗打开前重渲染开放能力组件。
  }

  return (
    <View className="min-h-screen motion-screen-enter" style={{ minHeight: '100vh', backgroundColor: '#F4F6FA', paddingBottom: '160rpx' }}>
      <OwnerTabPageHeader title="我的" description="授权后查看本人房产、报修与表决服务" />

      <View style={{ padding: '2rpx 32rpx 0' }}>
        <View className="bg-white" style={{ padding: '28rpx', border: '1rpx solid #DCE3EC', borderRadius: '16rpx' }}>
          <View className="flex items-center" style={{ gap: '18rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{ width: '64rpx', height: '64rpx', borderRadius: '16rpx', backgroundColor: '#EAF1FB' }}
            >
              <MiniIcon name="user" size={34} color="#1B4F9C" />
            </View>
            <View className="flex-1">
              <Text style={{ display: 'block', color: '#1A2230', fontSize: '30rpx', fontWeight: 700 }}>先授权，再匹配服务</Text>
              <Text style={{ display: 'block', marginTop: '4rpx', color: '#647184', fontSize: '23rpx' }}>手机号不等同于房产或投票资格</Text>
            </View>
          </View>
          <Text style={{ display: 'block', marginTop: '22rpx', color: '#5A6677', fontSize: '25rpx', lineHeight: 1.6 }}>
            {manualPhoneAuthorization
              ? '输入测试手机号后，系统会建立基础社区服务账户，并按后台已登记信息匹配服务。'
              : '使用微信授权手机号后，系统会建立基础社区服务账户，并按后台已登记信息匹配服务。'}
          </Text>
          <View
            onClick={() => setPhoneSheetVisible(true)}
            className="motion-press flex items-center justify-center"
            style={{ height: '88rpx', marginTop: '26rpx', borderRadius: '14rpx', backgroundColor: '#1B4F9C' }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: '29rpx', fontWeight: 700 }}>
              {manualPhoneAuthorization ? '输入手机号登录' : '授权微信手机号'}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ padding: '34rpx 32rpx 0' }}>
        <Text style={{ display: 'block', color: '#1A2230', fontSize: '28rpx', fontWeight: 700 }}>授权后可使用</Text>
        {[
          { icon: 'home' as const, title: '我的房产', description: '核对后台已登记的房产和表决代表关系' },
          { icon: 'wrench' as const, title: '我的报修单', description: '提交报修并查看真实处理进度' },
          { icon: 'vote' as const, title: '我的投票', description: '仅展示当前账户具有资格的议题' }
        ].map((item) => (
          <View key={item.title} className="bg-white flex items-center" style={{ marginTop: '14rpx', padding: '22rpx 24rpx', border: '1rpx solid #E1E6EE', borderRadius: '16rpx', gap: '18rpx' }}>
            <View className="flex items-center justify-center" style={{ flexShrink: 0, width: '56rpx', height: '56rpx', borderRadius: '14rpx', backgroundColor: '#F0F5F7' }}>
              <MiniIcon name={item.icon} size={30} color="#345B70" />
            </View>
            <View className="flex-1">
              <Text style={{ display: 'block', color: '#1A2230', fontSize: '28rpx', fontWeight: 600 }}>{item.title}</Text>
              <Text style={{ display: 'block', marginTop: '4rpx', color: '#5A6677', fontSize: '23rpx' }}>{item.description}</Text>
            </View>
          </View>
        ))}
      </View>

      {phoneSheetVisible && (
        <View
          onClick={() => setPhoneSheetVisible(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(16, 27, 43, 0.48)'
          }}
        >
          <View
            onClick={(event) => event.stopPropagation()}
            style={{
              padding: '18rpx 32rpx calc(36rpx + env(safe-area-inset-bottom))',
              borderRadius: '28rpx 28rpx 0 0',
              backgroundColor: '#FFFFFF'
            }}
          >
            <View style={{ width: '72rpx', height: '8rpx', margin: '0 auto', borderRadius: '999rpx', backgroundColor: '#DDE3EC' }} />
            <Text style={{ display: 'block', marginTop: '28rpx', color: '#1A2230', fontSize: '34rpx', fontWeight: 700 }}>
              {manualPhoneAuthorization ? '开发测试手机号' : '授权登录'}
            </Text>
            <Text style={{ display: 'block', marginTop: '10rpx', color: '#5A6677', fontSize: '25rpx', lineHeight: 1.6 }}>
              {manualPhoneAuthorization
                ? '当前体验版尚未开通微信取号，请输入测试手机号模拟授权结果。系统仍会在服务端建立账户并匹配已登记服务。'
                : '微信将先确认《隐私保护指引》和手机号授权。授权后，系统会建立基础社区服务账户，并使用该号码匹配已登记的服务。'}
            </Text>
            {manualPhoneAuthorization && (
              <View style={{ marginTop: '26rpx' }}>
                <Text style={{ display: 'block', color: '#344054', fontSize: '24rpx', fontWeight: 600 }}>手机号</Text>
                <Input
                  type="number"
                  maxlength={11}
                  value={manualPhone}
                  onInput={(event) => setManualPhone(event.detail.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder="请输入用于测试的手机号码"
                  placeholderStyle="color:#98A2B3"
                  style={{
                    boxSizing: 'border-box',
                    width: '100%',
                    height: '88rpx',
                    marginTop: '12rpx',
                    padding: '0 24rpx',
                    border: '1rpx solid #D9E0EA',
                    borderRadius: '14rpx',
                    backgroundColor: '#F7F9FC',
                    color: '#1A2230',
                    fontSize: '29rpx'
                  }}
                />
              </View>
            )}
            <View
              onClick={() => setAgreed((current) => !current)}
              className="motion-press flex items-start"
              style={{ marginTop: '28rpx', gap: '14rpx' }}
            >
              <View
                className="flex items-center justify-center"
                style={{ flexShrink: 0, width: '32rpx', height: '32rpx', marginTop: '2rpx', borderRadius: '999rpx', backgroundColor: agreed ? '#1B4F9C' : '#FFFFFF', border: agreed ? '1rpx solid #1B4F9C' : '1rpx solid #AAB5C4' }}
              >
                {agreed && <MiniIcon name="check" size={21} color="#FFFFFF" stroke={3.2} />}
              </View>
              <Text style={{ flex: 1, color: '#5A6677', fontSize: '24rpx', lineHeight: 1.55 }}>
                我已阅读授权说明，知悉手机号仅用于建立账户和匹配本人服务。
              </Text>
            </View>
            <View onClick={() => setNoticeVisible(true)} className="motion-press" style={{ marginTop: '14rpx', paddingLeft: '46rpx' }}>
              <Text style={{ color: '#1B4F9C', fontSize: '24rpx', fontWeight: 600 }}>查看授权说明</Text>
            </View>
            {manualPhoneAuthorization ? (
              <Button
                disabled={!agreed || phoneLoading}
                onClick={() => void authorizeDevelopmentPhone()}
                style={{
                  height: '92rpx',
                  marginTop: '28rpx',
                  borderRadius: '14rpx',
                  backgroundColor: agreed ? '#1B4F9C' : '#B7C5DC',
                  color: '#FFFFFF',
                  fontSize: '30rpx',
                  fontWeight: 700,
                  lineHeight: '92rpx'
                }}
              >
                {phoneLoading ? '正在登录' : '确认手机号并登录'}
              </Button>
            ) : (
              <Button
                openType={privacyAuthorizationRequired ? 'getPhoneNumber|agreePrivacyAuthorization' : 'getPhoneNumber'}
                disabled={!agreed || phoneLoading}
                onAgreePrivacyAuthorization={handleWechatPrivacyAuthorization}
                onGetPhoneNumber={handleWechatPhoneAuthorization}
                style={{
                  height: '92rpx',
                  marginTop: '28rpx',
                  borderRadius: '14rpx',
                  backgroundColor: agreed ? '#1B4F9C' : '#B7C5DC',
                  color: '#FFFFFF',
                  fontSize: '30rpx',
                  fontWeight: 700,
                  lineHeight: '92rpx'
                }}
              >
                {phoneLoading ? '正在授权' : '同意并授权微信手机号'}
              </Button>
            )}
          </View>
        </View>
      )}

      <WechatProfileConsentSheet
        visible={profileSheetVisible}
        onSkip={() => pendingSession && completeLogin(pendingSession)}
        onComplete={completeLogin}
      />

      {noticeVisible && (
        <View
          onClick={() => setNoticeVisible(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 400,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '48rpx',
            backgroundColor: 'rgba(16, 27, 43, 0.48)'
          }}
        >
          <View onClick={(event) => event.stopPropagation()} style={{ padding: '32rpx', borderRadius: '20rpx', backgroundColor: '#FFFFFF' }}>
            <Text style={{ display: 'block', color: '#1A2230', fontSize: '32rpx', fontWeight: 700 }}>授权说明</Text>
            <Text style={{ display: 'block', marginTop: '18rpx', color: '#5A6677', fontSize: '25rpx', lineHeight: 1.7 }}>
              {manualPhoneAuthorization
                ? <>1. 手工输入仅用于体验版模拟微信返回手机号；{`\n`}2. 系统仍由服务端建立账户并匹配已登记服务；{`\n`}3. 手机号不自动证明房产、实名或投票资格，正式版将恢复微信官方授权。</>
                : <>1. 微信手机号授权用于建立登录会话和匹配已登记的服务；{`\n`}2. 手机号不自动证明房产、实名或投票资格；{`\n`}3. 微信头像和昵称将在下一步另行询问，只用于本人资料展示。</>}
            </Text>
            <View onClick={() => setNoticeVisible(false)} className="motion-press flex items-center justify-center" style={{ height: '76rpx', marginTop: '20rpx' }}>
              <Text style={{ color: '#1B4F9C', fontSize: '28rpx', fontWeight: 700 }}>我知道了</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}

/** 已登录业主的真实资料页。 */
function AuthenticatedOwnerProfile({ user }: { user: UserInfo }) {
  const wechatProfileAvailable = env.PHONE_AUTH_MODE === 'wechat'
  const setSession = useStore((state) => state.setSession)
  const authLevel = user.auth_level ?? 1
  const authMeta = AUTH_LEVEL_META[authLevel] ?? AUTH_LEVEL_META[1]
  const [repairCount, setRepairCount] = useState<number | null>(null)
  const [propertyCount, setPropertyCount] = useState<number | null>(null)
  const [communityCount, setCommunityCount] = useState<number | null>(null)
  const [communityName, setCommunityName] = useState<string | null>(null)
  const [profileSheetVisible, setProfileSheetVisible] = useState(false)
  useOwnerModalTabBarVisibility(profileSheetVisible)
  const displayName = displayNameOf(user)
  const avatarUrl = user.wechat_avatar_url?.trim() || null

  useDidShow(async () => {
    try {
      // 个人资料显示自然人名下总房产，不随当前小区上下文缩减统计。
      const [repairs, properties] = await Promise.all([listMyRepairs(), listMyPropertyPortfolio()])
      setRepairCount(repairs.length)
      setPropertyCount(properties.length)
      setCommunityCount(new Set(properties.map((property) => property.tenantId)).size)
      setCommunityName(properties[0]?.communityName ?? null)
    } catch {
      // 汇总请求失败时不把未知数量误显示为 0，避免用户误判名下房产或历史记录。
      setRepairCount(null)
      setPropertyCount(null)
      setCommunityCount(null)
      setCommunityName(null)
    }
  })

  function toast(label: string) {
    Taro.showToast({ title: `${label} 敬请期待`, icon: 'none' })
  }

  const accountItems: ProfileRow[] = [
    { icon: 'bell', label: '消息中心', color: '#A44E3B', soft: '#FBEAE5', onClick: () => Taro.navigateTo({ url: '/pages/owner/messages/index' }) },
    { icon: 'shield', label: '实名认证', sub: `L${authLevel}`, color: '#197A5A', soft: '#E8F7F2', onClick: () => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' }) },
    { icon: 'settings', label: '设置', color: '#526174', soft: '#EEF1F5', onClick: () => Taro.navigateTo({ url: '/pages/owner/settings/index' }) }
  ]
  if (wechatProfileAvailable) {
    accountItems.unshift({
      icon: 'user',
      label: '微信头像和昵称',
      sub: avatarUrl || user.wechat_nickname ? '已授权' : '未设置',
      color: '#1B4F9C',
      soft: '#EAF1FB',
      onClick: () => setProfileSheetVisible(true)
    })
  }

  const groups: { title: string; items: ProfileRow[] }[] = [
    {
      title: '社区服务',
      items: [
        { icon: 'home', label: '我的房产', sub: propertyCount == null ? '暂不可用' : `${propertyCount} 套`, color: '#1B4F9C', soft: '#EAF1FB', onClick: () => Taro.navigateTo({ url: '/pages/owner/my-properties/index' }) },
        { icon: 'file', label: '我的投票历史', color: '#0B7480', soft: '#E2F4F5', onClick: () => Taro.navigateTo({ url: '/pages/owner/vote-history/index' }) },
        { icon: 'wrench', label: '我的报修单', badge: repairCount ?? undefined, color: '#B75C12', soft: '#FFF0DF', onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' }) }
      ]
    },
    {
      title: '账号与安全',
      items: accountItems
    }
  ]

  const propertySummary = propertyCount == null
    ? '房产信息暂不可用'
    : propertyCount === 0
      ? '尚未绑定房产'
      : communityCount != null && communityCount > 1
        ? `名下 ${propertyCount} 套房产，分布于 ${communityCount} 个小区`
        : `${communityName ?? '当前账户'} · 名下 ${propertyCount} 套房产`

  return (
    <View className="min-h-screen motion-screen-enter" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerTabPageHeader title="我的" description="管理身份、房产与个人服务" />

      <View style={{ padding: '8rpx 32rpx 200rpx' }}>
        <View
          style={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: '16rpx',
            backgroundColor: '#1B4F9C',
            backgroundImage: PROFILE_IDENTITY_BACKGROUND,
            boxShadow: '0 16rpx 34rpx -22rpx rgba(18, 58, 109, 0.56)'
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: '-20rpx',
              right: '-24rpx',
              width: '286rpx',
              height: '250rpx',
              opacity: 0.12,
              pointerEvents: 'none',
              backgroundImage: PROFILE_IDENTITY_GRID,
              backgroundSize: '42rpx 42rpx'
            }}
          />
          <View style={{ position: 'relative', zIndex: 1 }}>
            <View className="flex items-center" style={{ gap: '22rpx', padding: '30rpx 26rpx' }}>
              <View
                className="flex items-center justify-center shrink-0"
                style={{
                  width: '92rpx',
                  height: '92rpx',
                  border: '2rpx solid rgba(255,255,255,0.38)',
                  borderRadius: '999rpx',
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  overflow: 'hidden'
                }}
              >
                {avatarUrl ? (
                  <Image src={avatarUrl} mode="aspectFill" style={{ width: '92rpx', height: '92rpx' }} />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontSize: '38rpx', fontWeight: 700 }}>{avatarTextOf(displayName)}</Text>
                )}
              </View>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <View className="flex items-center" style={{ gap: '12rpx' }}>
                  <Text style={{ color: '#FFFFFF', fontSize: '32rpx', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</Text>
                  <View style={{ flexShrink: 0, padding: '5rpx 11rpx', border: '1rpx solid rgba(255,255,255,0.22)', borderRadius: '8rpx', backgroundColor: 'rgba(255,255,255,0.14)' }}>
                    <Text style={{ color: '#FFFFFF', fontSize: '19rpx', fontWeight: 600 }}>{authMeta.label}</Text>
                  </View>
                </View>
                <Text style={{ display: 'block', marginTop: '8rpx', color: 'rgba(255,255,255,0.78)', fontSize: '23rpx', lineHeight: 1.45 }}>
                  {propertySummary}
                </Text>
              </View>
            </View>
            <View className="flex" style={{ borderTop: '1rpx solid rgba(255,255,255,0.16)', backgroundColor: 'rgba(7, 31, 68, 0.14)' }}>
              {[
                { n: propertyCount == null ? '--' : String(propertyCount), l: '名下房产' },
                { n: repairCount == null ? '--' : String(repairCount), l: '报修记录' }
              ].map((item, index) => (
                <View key={item.l} className="flex-1 flex items-baseline justify-center" style={{ gap: '8rpx', padding: '21rpx 0', borderLeft: index > 0 ? '1rpx solid rgba(255,255,255,0.16)' : 'none' }}>
                  <Text style={{ color: '#FFFFFF', fontSize: '30rpx', fontWeight: 700 }}>{item.n}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: '22rpx' }}>{item.l}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {groups.map((group, groupIndex) => (
          <View key={group.title} className={`motion-stagger motion-stagger-${groupIndex + 1}`} style={{ marginTop: '30rpx' }}>
            <Text style={{ display: 'block', marginBottom: '12rpx', color: '#344054', fontSize: '24rpx', fontWeight: 700 }}>{group.title}</Text>
            <View className="bg-white" style={{ padding: '0 24rpx', border: '1rpx solid #E1E6EE', borderRadius: '16rpx', boxShadow: '0 10rpx 28rpx -26rpx rgba(24,50,84,0.32)' }}>
              {group.items.map((item, index) => (
                <View
                  key={item.label}
                  className="motion-press flex items-center"
                  onClick={item.onClick}
                  style={{ gap: '18rpx', minHeight: '96rpx', borderTop: index > 0 ? '1rpx solid #ECEEF2' : 'none' }}
                >
                  <View className="flex items-center justify-center" style={{ width: '52rpx', height: '52rpx', borderRadius: '14rpx', backgroundColor: item.soft ?? '#EEF3F9' }}>
                    <MiniIcon name={item.icon} size={29} color={item.color ?? '#1B4F9C'} />
                  </View>
                  <Text className="flex-1" style={{ color: '#1A2230', fontSize: '28rpx' }}>{item.label}</Text>
                  {item.badge ? (
                    <View className="flex items-center justify-center" style={{ minWidth: '34rpx', height: '34rpx', padding: '0 9rpx', borderRadius: '999rpx', backgroundColor: '#D14343' }}>
                      <Text style={{ color: '#FFFFFF', fontSize: '20rpx', fontWeight: 700 }}>{item.badge}</Text>
                    </View>
                  ) : item.sub ? (
                    <Text style={{ color: '#7B8798', fontSize: '23rpx' }}>{item.sub}</Text>
                  ) : null}
                  <MiniIcon name="chevron-right" size={26} color="#8A93A2" />
                </View>
              ))}
            </View>
          </View>
        ))}

        <View style={{ marginTop: '30rpx' }}>
          <Text style={{ display: 'block', marginBottom: '12rpx', color: '#344054', fontSize: '24rpx', fontWeight: 700 }}>支持与关于</Text>
          <View className="bg-white" style={{ padding: '0 24rpx', border: '1rpx solid #E1E6EE', borderRadius: '16rpx' }}>
            {[
              { icon: 'help' as const, label: '帮助与反馈' },
              { icon: 'file' as const, label: '关于盘古·业主自治' }
            ].map((item, index) => (
              <View key={item.label} className="motion-press flex items-center" onClick={() => toast(item.label)} style={{ gap: '18rpx', minHeight: '96rpx', borderTop: index > 0 ? '1rpx solid #ECEEF2' : 'none' }}>
                <View className="flex items-center justify-center" style={{ width: '52rpx', height: '52rpx', borderRadius: '14rpx', backgroundColor: '#F1F3F6' }}>
                  <MiniIcon name={item.icon} size={29} color="#5A6677" />
                </View>
                <Text className="flex-1" style={{ color: '#1A2230', fontSize: '28rpx' }}>{item.label}</Text>
                <MiniIcon name="chevron-right" size={26} color="#8A93A2" />
              </View>
            ))}
          </View>
        </View>

        <Text className="text-center" style={{ display: 'block', margin: '40rpx 0 24rpx', color: '#8A93A2', fontSize: '22rpx' }}>
          盘古·业主自治 v2.6.0
        </Text>
      </View>

      {wechatProfileAvailable && (
        <WechatProfileConsentSheet
          visible={profileSheetVisible}
          onSkip={() => setProfileSheetVisible(false)}
          onComplete={(session) => {
            setSession(session)
            setProfileSheetVisible(false)
          }}
        />
      )}
    </View>
  )
}

export default function OwnerProfile() {
  const user = useStore((state) => state.user)
  return user ? <AuthenticatedOwnerProfile user={user} /> : <GuestOwnerProfile />
}
