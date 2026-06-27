import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'

/** 双身份用户选择页（本期占位）——依赖后端 PR-A 自动判定。 */
export default function IdentitySwitch() {
  return (
    <View className="min-h-screen bg-white px-6 pt-8">
      <Text className="block text-2xl font-semibold text-neutral-900">身份切换</Text>
      <Text className="block mt-2 text-sm text-neutral-700">
        本期占位页——后端 PR-A 上线后用于双身份用户选择登录身份。
      </Text>
      <Button className="mt-8 h-12 bg-primary text-white rounded-btn" onClick={() => Taro.navigateBack()}>
        返回
      </Button>
    </View>
  )
}
