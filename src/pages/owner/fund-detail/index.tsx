import { View, Text, ScrollView } from '@tarojs/components'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

const FUND_RECORDS = [
  { id: 'f1', name: '1-6 号楼电梯更换（在途）', amount: -640000, date: '2026-06-18', status: '在途' },
  { id: 'f2', name: '地下车库防水维修', amount: -640000, date: '2026-05-31', status: '已划付' },
  { id: 'f3', name: '外墙保温层修缮', amount: -1580000, date: '2026-03-12', status: '已划付' },
  { id: 'f4', name: '维修资金利息归集', amount: 64200, date: '2026-01-02', status: '入账' }
]

function money(value: number): string {
  return (value / 10000).toFixed(value % 10000 === 0 ? 0 : 2)
}

export default function FundDetail() {
  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="信托制双签存证" />
      <ScrollView scrollY style={{ flex: 1, minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx 48rpx' }}>
          <View
            style={{
              padding: '32rpx',
              borderRadius: '24rpx',
              backgroundColor: '#1B4F9C',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text style={{ display: 'block', fontSize: '26rpx', color: 'rgba(255,255,255,0.8)' }}>
              维修资金 · 可用余额
            </Text>
            <Text style={{ display: 'block', fontSize: '52rpx', fontWeight: 700, color: '#FFFFFF', marginTop: '12rpx' }}>
              ¥1,514.0万
            </Text>
            <View className="flex items-center" style={{ gap: '12rpx', marginTop: '20rpx' }}>
              <MiniIcon name="shield" size={28} color="#FFFFFF" stroke={2} />
              <Text style={{ fontSize: '24rpx', color: 'rgba(255,255,255,0.85)' }}>
                信托制管理 · 每笔动用需「业委会 + 监管行」双签
              </Text>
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
            双签存证流水
          </Text>
          {FUND_RECORDS.map((record) => {
            const payout = record.amount < 0
            return (
              <View
                key={record.id}
                className="bg-white"
                style={{
                  padding: '28rpx',
                  borderRadius: '24rpx',
                  marginBottom: '20rpx',
                  boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                }}
              >
                <View className="flex items-center justify-between" style={{ gap: '24rpx' }}>
                  <View className="flex-1">
                    <Text style={{ display: 'block', fontSize: '28rpx', color: '#1A2230' }}>
                      {record.name}
                    </Text>
                    <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2', marginTop: '6rpx' }}>
                      {record.date} · {record.status}
                    </Text>
                  </View>
                  <Text style={{ fontSize: '30rpx', fontWeight: 700, color: payout ? '#D14343' : '#2E9E5B' }}>
                    {payout ? '-' : '+'}¥{money(Math.abs(record.amount))}万
                  </Text>
                </View>
                {payout && (
                  <View
                    className="flex items-center"
                    style={{ gap: '24rpx', marginTop: '20rpx', paddingTop: '20rpx', borderTop: '1rpx solid #ECEEF2' }}
                  >
                    <View className="flex items-center" style={{ gap: '4rpx' }}>
                      <MiniIcon name="check" size={22} color="#2E9E5B" stroke={3} />
                      <Text style={{ fontSize: '23rpx', color: '#2E9E5B' }}>业委会已签</Text>
                    </View>
                    <View className="flex items-center" style={{ gap: '4rpx' }}>
                      <MiniIcon name="check" size={22} color="#2E9E5B" stroke={3} />
                      <Text style={{ fontSize: '23rpx', color: '#2E9E5B' }}>监管银行已签</Text>
                    </View>
                    <View className="flex items-center" style={{ gap: '4rpx', marginLeft: 'auto' }}>
                      <MiniIcon name="link" size={22} color="#1B4F9C" stroke={2} />
                      <Text style={{ fontSize: '22rpx', color: '#1B4F9C', fontFamily: 'monospace' }}>已上链</Text>
                    </View>
                  </View>
                )}
              </View>
            )
          })}
        </View>
      </ScrollView>
    </View>
  )
}
