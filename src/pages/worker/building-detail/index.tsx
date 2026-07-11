import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listOwnersByBuilding, type OwnerProfile } from '@/lib/owner'
import MiniIcon from '@/components/common/MiniIcon'
import { getWorkerRoleView } from '@/lib/worker-role'

function voteLabel(owner: OwnerProfile): { label: string; color: string; bg: string } {
  if (owner.votedCurrent === true) return { label: '已投', color: '#2E9E5B', bg: '#E8F5EE' }
  if (owner.votedCurrent === false) return { label: '未投', color: '#717182', bg: '#EFEFF2' }
  return { label: '待确认', color: '#C76E27', bg: '#FCEFE3' }
}

export default function BuildingDetail() {
  const router = useRouter()
  const buildingId = Number(router.params.id)
  const user = useStore((s) => s.user)
  const role = getWorkerRoleView(user)
  const [owners, setOwners] = useState<OwnerProfile[]>([])
  const [loading, setLoading] = useState(true)

  useDidShow(async () => {
    setLoading(true)
    try {
      setOwners(await listOwnersByBuilding(buildingId))
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  const totalArea = owners.reduce((sum, o) => sum + o.buildAreaSqm, 0)

  return (
    <View className="min-h-screen bg-white">
      <View className="bg-white">
        <View className="flex items-center" style={{ height: '88rpx', padding: '0 16rpx' }}>
          <View
            className="flex items-center justify-center"
            onClick={() => Taro.navigateBack()}
            style={{ width: '72rpx', height: '72rpx', borderRadius: '999rpx' }}
          >
            <MiniIcon name="chevron-left" size={34} color="#0B0B0F" stroke={3} />
          </View>
          <Text className="flex-1" style={{ textAlign: 'center', fontSize: '34rpx', fontWeight: 600, color: '#0B0B0F' }}>
            楼栋 #{buildingId} · 楼栋详情
          </Text>
          <View className="flex items-center justify-center" style={{ width: '72rpx', height: '72rpx' }}>
            <MiniIcon name="search" size={34} color="#0B0B0F" stroke={3} />
          </View>
        </View>
      </View>

      <ScrollView scrollY>
        <View style={{ paddingBottom: '156rpx' }}>
          <View style={{ padding: '16rpx 32rpx 28rpx' }}>
            <View
              style={{
                padding: '32rpx',
                borderRadius: '28rpx',
                background: `linear-gradient(120deg, ${role.color}, ${role.colorDark})`
              }}
            >
              <View className="flex items-center" style={{ gap: '14rpx' }}>
                <MiniIcon name="building" size={38} color="#FFFFFF" stroke={3} />
                <Text style={{ fontSize: '34rpx', fontWeight: 700, color: '#FFFFFF' }}>
                  盘古花园 #{buildingId}
                </Text>
              </View>
              <View className="flex" style={{ gap: '38rpx', marginTop: '26rpx' }}>
                {[
                  { value: owners.length, label: '户数' },
                  { value: Math.max(1, Math.ceil(owners.length / 4)), label: '单元' },
                  { value: Math.round(totalArea).toLocaleString(), label: '专有面积㎡' }
                ].map((item) => (
                  <View key={item.label}>
                    <Text style={{ display: 'block', color: '#FFFFFF', fontSize: '32rpx', fontWeight: 700, lineHeight: 1 }}>
                      {item.value}
                    </Text>
                    <Text style={{ display: 'block', color: 'rgba(255,255,255,0.78)', fontSize: '21rpx', marginTop: '8rpx' }}>
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={{ padding: '0 32rpx' }}>
            <View className="flex items-center justify-between" style={{ marginBottom: '16rpx' }}>
              <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#0B0B0F' }}>业主名册</Text>
              <Text style={{ fontSize: '23rpx', color: '#9A9AA5' }}>owner:list · 姓名脱敏</Text>
            </View>

            <View className="bg-white" style={{ borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.06)', overflow: 'hidden' }}>
              {loading ? (
                <Text style={{ display: 'block', padding: '80rpx 0', textAlign: 'center', color: '#9A9AA5' }}>
                  加载中…
                </Text>
              ) : owners.length === 0 ? (
                <Text style={{ display: 'block', padding: '80rpx 0', textAlign: 'center', color: '#9A9AA5' }}>
                  暂无业主数据
                </Text>
              ) : (
                owners.map((owner, i) => {
                  const vote = voteLabel(owner)
                  return (
                    <View
                      key={owner.uid}
                      className="flex items-center"
                      style={{ padding: '24rpx 28rpx', borderTop: i > 0 ? '1rpx solid #F1F1F4' : 'none' }}
                    >
                      <View
                        className="flex items-center justify-center"
                        style={{ width: '72rpx', height: '72rpx', borderRadius: '18rpx', backgroundColor: '#F3F3F5' }}
                      >
                        <Text style={{ fontSize: '26rpx', fontWeight: 600, color: '#717182' }}>
                          {owner.nickName.slice(0, 1)}
                        </Text>
                      </View>
                      <View className="flex-1" style={{ marginLeft: '22rpx' }}>
                        <View className="flex items-center" style={{ gap: '14rpx' }}>
                          <Text style={{ fontSize: '28rpx', fontWeight: 600, color: '#0B0B0F' }}>{owner.nickName}</Text>
                          <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>{owner.roomId} 室</Text>
                        </View>
                        <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '22rpx', color: owner.authLevel >= 2 ? '#2E9E5B' : '#B6B6BE' }}>
                          {owner.authLevel >= 2 ? '✓ 已认证' : '未认证'} · {owner.phoneMasked}
                        </Text>
                      </View>
                      <View style={{ padding: '4rpx 14rpx', borderRadius: '8rpx', backgroundColor: vote.bg }}>
                        <Text style={{ color: vote.color, fontSize: '21rpx', fontWeight: 600 }}>{vote.label}</Text>
                      </View>
                      <View
                        className="flex items-center justify-center"
                        style={{ marginLeft: '16rpx', width: '68rpx', height: '68rpx', borderRadius: '999rpx', backgroundColor: role.soft }}
                      >
                        <MiniIcon name="phone" size={30} color={role.color} stroke={3} />
                      </View>
                    </View>
                  )
                })
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        className="fixed left-0 right-0 bottom-0 bg-white flex"
        style={{ gap: '20rpx', padding: '20rpx 32rpx 44rpx', borderTop: '1rpx solid rgba(0,0,0,0.07)' }}
      >
        <View
          className="flex-1 flex items-center justify-center"
          style={{ height: '96rpx', borderRadius: '28rpx', backgroundColor: '#F3F3F5' }}
        >
          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#0B0B0F' }}>上门记录</Text>
        </View>
        <View
          className="flex-1 flex items-center justify-center"
          style={{ height: '96rpx', borderRadius: '28rpx', backgroundColor: role.color }}
        >
          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#FFFFFF' }}>一键拨号</Text>
        </View>
      </View>
    </View>
  )
}
