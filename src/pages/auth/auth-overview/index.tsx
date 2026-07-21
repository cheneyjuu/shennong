// 关联业务：向业主说明 L1/L2/L3 身份核验等级及对应的线上办理范围。
import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import useStore from '@/lib/store'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

const LEVELS: {
  lv: number
  name: string
  icon: MiniIconName
  color: string
  bg: string
  desc: string
  can: string[]
}[] = [
  {
    lv: 1,
    name: 'L1 基础认证',
    icon: 'phone',
    color: '#8A93A2',
    bg: '#EFF1F4',
    desc: '手机号验证',
    can: ['浏览公告与公示', '查看议题详情', '提交报修申请']
  },
  {
    lv: 2,
    name: 'L2 实名认证',
    icon: 'id-card',
    color: '#2E9E5B',
    bg: '#E6F4EC',
    desc: '姓名 + 身份证 + OCR',
    can: ['参与维修方案和业主大会表决', '参与一般或重大决议投票', '绑定名下房产']
  },
  {
    lv: 3,
    name: 'L3 刷脸认证',
    icon: 'face',
    color: '#1B4F9C',
    bg: '#EAF1FB',
    desc: '活体人脸核验',
    can: ['参与业委会选举线上投票', '核验本次投票为本人操作']
  }
]

export default function AuthOverview() {
  const authLevel = useStore((s) => s.user?.auth_level ?? 1)

  function goUpgrade(level: number) {
    Taro.navigateTo({
      url: level === 2 ? '/pages/auth/auth-l2/index' : '/pages/auth/auth-l3-face/index'
    })
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="实名认证" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '24rpx 32rpx 48rpx'
          }}
        >
          <View
            style={{
              padding: '36rpx',
              borderRadius: '24rpx',
              backgroundColor: '#1B4F9C',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <View className="flex items-center" style={{ gap: '24rpx' }}>
              <MiniIcon name="shield" size={60} color="#FFFFFF" />
              <View className="flex-1">
                <Text style={{ display: 'block', color: '#FFFFFF', fontSize: '32rpx', fontWeight: 600 }}>
                  当前认证等级：L{authLevel}
                </Text>
                <Text style={{ display: 'block', color: 'rgba(255,255,255,0.8)', fontSize: '24rpx', marginTop: '4rpx' }}>
                  L2 可参与共同决定，业委会选举线上投票需 L3
                </Text>
              </View>
            </View>
          </View>

          <View className="flex flex-col" style={{ gap: '24rpx', marginTop: '32rpx' }}>
            {LEVELS.map((item) => {
              const done = authLevel >= item.lv
              const isNext = authLevel + 1 === item.lv
              return (
                <View
                  key={item.lv}
                  className="bg-white"
                  style={{
                    padding: '32rpx',
                    borderRadius: '24rpx',
                    boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                  }}
                >
                  <View className="flex items-center" style={{ gap: '24rpx' }}>
                    <View
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: '92rpx',
                        height: '92rpx',
                        borderRadius: '24rpx',
                        backgroundColor: item.bg
                      }}
                    >
                      <MiniIcon name={item.icon} size={48} color={item.color} />
                    </View>
                    <View className="flex-1">
                      <View className="flex items-center" style={{ gap: '16rpx' }}>
                        <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
                          {item.name}
                        </Text>
                        {done && (
                          <View className="flex items-center" style={{ gap: '2rpx' }}>
                            <MiniIcon name="check" size={22} color={item.color} stroke={3} />
                            <Text style={{ fontSize: '22rpx', color: item.color, fontWeight: 600 }}>已完成</Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ display: 'block', fontSize: '24rpx', color: '#5A6677', marginTop: '4rpx' }}>
                        {item.desc}
                      </Text>
                    </View>
                  </View>

                  <View style={{ marginTop: '24rpx', paddingTop: '24rpx', borderTop: '1rpx solid #ECEEF2' }}>
                    {item.can.map((label) => (
                      <View key={label} className="flex items-center" style={{ gap: '16rpx', padding: '6rpx 0' }}>
                        <MiniIcon name={done ? 'check' : 'lock'} size={26} color={done ? item.color : '#8A93A2'} stroke={3} />
                        <Text style={{ fontSize: '26rpx', color: done ? '#1A2230' : '#8A93A2' }}>
                          {label}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {isNext && (
                    <Button
                      onClick={() => goUpgrade(item.lv)}
                      style={{
                        marginTop: '28rpx',
                        height: '96rpx',
                        borderRadius: '16rpx',
                        backgroundColor: item.lv === 3 ? '#1B4F9C' : '#2E9E5B',
                        color: '#FFFFFF',
                        fontSize: '30rpx',
                        fontWeight: 600,
                        lineHeight: '96rpx'
                      }}
                    >
                      升级到 {item.name}
                    </Button>
                  )}
                </View>
              )
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
