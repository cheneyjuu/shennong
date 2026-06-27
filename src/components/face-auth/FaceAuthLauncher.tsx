import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'

interface Props {
  /** 触发刷脸的原因展示给用户（如"本议题为重大决议，需刷脸认证"） */
  reason: string
  /** 跳到刷脸页时附带的 returnPage 参数（成功后回此页） */
  returnPage: string
}

/**
 * 刷脸前置入口卡片。点击后跳 /pages/auth/auth-l3-face/index?return=...
 * 刷脸页完成后通过 navigateBack 回此页，调用者通过 store.voteDraft 恢复上下文。
 */
export function FaceAuthLauncher({ reason, returnPage }: Props) {
  function launch() {
    Taro.navigateTo({ url: `/pages/auth/auth-l3-face/index?return=${encodeURIComponent(returnPage)}` })
  }

  return (
    <View
      className="mx-4 my-3 p-4 rounded-card bg-danger-bg"
      style={{ border: '1px solid rgba(209, 67, 67, 0.2)' }}
    >
      <Text className="block text-sm font-semibold text-danger">⚠ 需刷脸认证（L3）</Text>
      <Text className="block mt-2 text-xs text-neutral-700">{reason}</Text>
      <Button className="mt-3 bg-danger text-white rounded-btn" onClick={launch}>
        立即刷脸
      </Button>
    </View>
  )
}
