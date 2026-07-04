import { View, Text, ScrollView } from '@tarojs/components'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'

const INCOME_MONTHLY = [
  { month: '1月', value: 4.2 },
  { month: '2月', value: 3.8 },
  { month: '3月', value: 5.1 },
  { month: '4月', value: 4.6 },
  { month: '5月', value: 5.4 },
  { month: '6月', value: 6.2 }
]

const INCOME_FLOWS = [
  { id: 'i1', name: '地面停车收费', amount: 38600, date: '2026-06-22' },
  { id: 'i2', name: '电梯广告位租赁', amount: 12000, date: '2026-06-15' },
  { id: 'i3', name: '快递柜场地租金', amount: 8000, date: '2026-06-10' },
  { id: 'i4', name: '临时场地占用费', amount: 3400, date: '2026-06-04' }
]

function money(value: number): string {
  return (value / 10000).toFixed(value % 10000 === 0 ? 0 : 2)
}

export default function IncomeDetail() {
  const max = Math.max(...INCOME_MONTHLY.map((item) => item.value))

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="公共收益月度明细" />
      <ScrollView scrollY style={{ flex: 1, minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx 48rpx' }}>
          <View
            className="bg-white"
            style={{ padding: '32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
          >
            <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 600, color: '#1A2230' }}>
              2026 年月度收益（万元）
            </Text>
            <View className="flex justify-between" style={{ height: '300rpx', marginTop: '28rpx', gap: '16rpx' }}>
              {INCOME_MONTHLY.map((item, index) => {
                const isLast = index === INCOME_MONTHLY.length - 1
                return (
                  <View key={item.month} className="flex-1 flex flex-col items-center justify-end" style={{ gap: '8rpx' }}>
                    <View
                      style={{
                        width: '100%',
                        height: `${Math.round((item.value / max) * 230)}rpx`,
                        minHeight: '24rpx',
                        borderRadius: '8rpx 8rpx 0 0',
                        backgroundColor: isLast ? '#2E9E5B' : '#D9E6F8'
                      }}
                    />
                    <Text style={{ fontSize: '22rpx', color: '#8A93A2' }}>{item.month}</Text>
                  </View>
                )
              })}
            </View>
          </View>

          <Text
            style={{
              display: 'block',
              fontSize: '26rpx',
              fontWeight: 600,
              color: '#5A6677',
              margin: '32rpx 8rpx 20rpx'
            }}
          >
            6 月收益流水
          </Text>
          <View
            className="bg-white"
            style={{ padding: '8rpx 32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
          >
            {INCOME_FLOWS.map((flow, index) => (
              <View
                key={flow.id}
                className="flex items-center justify-between"
                style={{ padding: '28rpx 0', borderTop: index > 0 ? '1rpx solid #ECEEF2' : 'none' }}
              >
                <View>
                  <Text style={{ display: 'block', fontSize: '28rpx', color: '#1A2230' }}>{flow.name}</Text>
                  <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2', marginTop: '6rpx' }}>{flow.date}</Text>
                </View>
                <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#2E9E5B' }}>
                  +¥{money(flow.amount)}万
                </Text>
              </View>
            ))}
          </View>
          <Text
            className="text-center"
            style={{ display: 'block', fontSize: '24rpx', color: '#8A93A2', marginTop: '32rpx' }}
          >
            全部收益已进入公共收益专户，受业主监督
          </Text>
        </View>
      </ScrollView>
    </View>
  )
}
