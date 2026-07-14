// 关联业务：业主在设置中查看当前微信授权账户事实、进入已实现的服务入口并安全退出当前会话。
import { View, Text, Button, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import useStore from '@/lib/store'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

interface Row {
  icon: MiniIconName
  label: string
  sub?: string
  danger?: boolean
  onClick?: () => void
}

function RowGroup({ rows }: { rows: Row[] }) {
  return (
    <View
      className="bg-white"
      style={{
        padding: '4rpx 32rpx',
        borderRadius: '24rpx',
        boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
      }}
    >
      {rows.map((row, i) => (
        <View
          key={row.label}
          className={`flex items-center${row.onClick ? ' motion-press' : ''}`}
          onClick={row.onClick}
          style={{
            gap: '24rpx',
            padding: '28rpx 0',
            borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
          }}
        >
          <MiniIcon name={row.icon} size={38} color={row.danger ? '#D14343' : '#5A6677'} />
          <Text
            className="flex-1"
            style={{
              fontSize: '30rpx',
              color: row.danger ? '#D14343' : '#1A2230'
            }}
          >
            {row.label}
          </Text>
          {row.sub && <Text style={{ fontSize: '26rpx', color: '#8A93A2' }}>{row.sub}</Text>}
          {row.onClick && <Text style={{ fontSize: '34rpx', color: '#8A93A2' }}>›</Text>}
        </View>
      ))}
    </View>
  )
}

function maskPhone(phone?: string | null): string {
  const value = phone?.trim() ?? ''
  if (!/^1\d{10}$/.test(value)) return '未授权'
  return `${value.slice(0, 3)}****${value.slice(-4)}`
}

function authLevelLabel(level?: number | null): string {
  const normalized = Math.max(1, level ?? 1)
  if (normalized >= 3) return `L${normalized} 刷脸认证`
  if (normalized === 2) return 'L2 实名认证'
  return 'L1 手机号认证'
}

function miniProgramVersionLabel(): string {
  try {
    const info = Taro.getAccountInfoSync()
    const version = info.miniProgram.version?.trim()
    if (version) return `v${version}`
    return info.miniProgram.envVersion === 'release' ? '正式版' : '开发版'
  } catch {
    return '当前版本'
  }
}

export default function SettingsPage() {
  const user = useStore((s) => s.user)
  const clearSessionState = useStore((s) => s.clearSessionState)
  const phone = maskPhone(user?.phone)
  const version = miniProgramVersionLabel()

  function showPhoneAuthorization() {
    Taro.showModal({
      title: '授权手机号',
      content: user?.phone
        ? `当前微信授权手机号：${phone}。手机号由微信授权提供，暂不支持在小程序内修改。`
        : '当前会话未取得微信授权手机号，请退出后重新授权登录。',
      showCancel: false
    })
  }

  function openPrivacyPolicy() {
    Taro.openPrivacyContract({
      fail: () => Taro.showToast({ title: '暂无法打开隐私政策，请稍后重试', icon: 'none' })
    })
  }

  function showAccountCancellation() {
    Taro.showModal({
      title: '账号注销',
      content: '账号注销会影响房产绑定、报修记录和表决服务。当前版本暂不支持在小程序内发起注销申请，请联系所在小区管理员核验处理。',
      showCancel: false
    })
  }

  function showAbout() {
    Taro.showModal({
      title: '关于盘古·业主自治',
      content: `当前版本：${version}\n为业主提供房产、报修、公示与表决服务。`,
      showCancel: false
    })
  }

  const accountRows: Row[] = [
    { icon: 'phone', label: '授权手机号', sub: phone, onClick: showPhoneAuthorization },
    {
      icon: 'shield',
      label: '实名认证',
      sub: authLevelLabel(user?.auth_level),
      onClick: () => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })
    },
    { icon: 'shield', label: '注销账号', danger: true, onClick: showAccountCancellation }
  ]

  const generalRows: Row[] = [
    { icon: 'bell', label: '消息中心', onClick: () => Taro.navigateTo({ url: '/pages/owner/messages/index' }) },
    { icon: 'lock', label: '隐私政策', onClick: openPrivacyPolicy },
    { icon: 'info', label: '关于盘古·业主自治', sub: version, onClick: showAbout }
  ]

  function logout() {
    Taro.showModal({
      title: '退出登录',
      content: '确认要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          clearSessionState()
          Taro.reLaunch({ url: '/pages/owner/home/index' })
        }
      }
    })
  }

  return (
    <View
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: '#F4F6FA'
      }}
    >
      <OwnerNavHeader title="设置" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '32rpx 32rpx calc(48rpx + env(safe-area-inset-bottom))' }}>
          <Text
            style={{
              display: 'block',
              fontSize: '24rpx',
              color: '#8A93A2',
              margin: '0 8rpx 16rpx'
            }}
          >
            账号安全
          </Text>
          <RowGroup rows={accountRows} />

          <Text
            style={{
              display: 'block',
              fontSize: '24rpx',
              color: '#8A93A2',
              margin: '40rpx 8rpx 16rpx'
            }}
          >
            通用
          </Text>
          <RowGroup rows={generalRows} />

          <Button
            onClick={logout}
            style={{
              marginTop: '48rpx',
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: '#FFFFFF',
              color: '#D14343',
              fontSize: '32rpx',
              fontWeight: 600,
              lineHeight: '96rpx',
              boxShadow: 'none'
            }}
          >
            退出登录
          </Button>
        </View>
      </ScrollView>
    </View>
  )
}
