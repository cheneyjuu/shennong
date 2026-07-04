import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

/**
 * 阳光公示页——对齐 shennong 设计稿 Disclosure.tsx 的「公共收益」首屏布局。
 *
 * 设计要点：
 * 1. 顶部白底标题「阳光公示」+ 4 个 Tab：公共收益/维修资金/财务季报/工程验收
 * 2. 「本年累计公共收益」大卡（数字 + 6 个月柱状图占位）
 * 3. 收益构成列表（停车 / 广告 / 其他）
 * 4. 维修资金 Tab：蓝色账户总额卡 + 已用/在途/可用 三列 + 流水列表
 *
 * 本期后端公示模块完整接入前用 mock 数据，对齐 UI 即可。
 */
const TABS = [
  { key: 'income', label: '公共收益' },
  { key: 'fund', label: '维修资金' },
  { key: 'report', label: '财务季报' },
  { key: 'accept', label: '工程验收' }
] as const

type TabKey = (typeof TABS)[number]['key']

const INCOME_MONTHLY = [
  { month: '1月', value: 4.2 },
  { month: '2月', value: 3.8 },
  { month: '3月', value: 5.1 },
  { month: '4月', value: 4.6 },
  { month: '5月', value: 5.4 },
  { month: '6月', value: 6.2 }
]

const COMPOSITION = [
  { name: '地面停车收费', pct: '62%', color: '#1B4F9C' },
  { name: '广告位 / 场地租赁', pct: '26%', color: '#0E9DA8' },
  { name: '其他经营收入', pct: '12%', color: '#E08A1E' }
]

const FUND_RECORDS = [
  { id: 1, title: '电梯年度保养', amount: -86000, status: '已支出', date: '2026-06-12' },
  { id: 2, title: '维修资金归集', amount: 320000, status: '已入账', date: '2026-06-01' },
  { id: 3, title: '车库防水维修', amount: -184000, status: '已支出', date: '2026-05-22' }
]

const EMPTY_TABS = {
  report: {
    icon: 'file',
    title: '2026 年第一季度财务报告已公示',
    sub: '点击查看完整收支明细 PDF'
  },
  accept: {
    icon: 'wrench',
    title: '地下车库防水维修工程已验收',
    sub: '附验收报告、影像资料与决算清单'
  }
} as const satisfies Record<'report' | 'accept', { icon: 'file' | 'wrench'; title: string; sub: string }>

export default function Disclosure() {
  const [active, setActive] = useState<TabKey>('income')

  return (
    <View
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: '#F4F6FA', overflowX: 'hidden' }}
    >
      {/* 顶部标题 + Tab 栏 */}
      <View className="bg-white sticky top-0 z-10">
        <MockStatusBar />
        <View
          className="text-center"
          style={{ padding: '0 0 16rpx', fontSize: '34rpx', fontWeight: 600, color: '#1A2230' }}
        >
          <Text>阳光公示</Text>
        </View>
        <ScrollView scrollX style={{ borderBottom: '1rpx solid #ECEEF2' }}>
          <View className="flex">
            {TABS.map((t) => {
              const on = active === t.key
              return (
                <View
                  key={t.key}
                  className="relative"
                  onClick={() => setActive(t.key)}
                  style={{ padding: '8rpx 32rpx 20rpx', whiteSpace: 'nowrap' }}
                >
                  <Text
                    style={{
                      fontSize: '28rpx',
                      fontWeight: on ? 600 : 400,
                      color: on ? '#1B4F9C' : '#5A6677'
                    }}
                  >
                    {t.label}
                  </Text>
                  {on && (
                    <View
                      className="absolute"
                      style={{
                        left: '50%',
                        bottom: 0,
                        transform: 'translateX(-50%)',
                        width: '48rpx',
                        height: '6rpx',
                        borderRadius: '6rpx',
                        backgroundColor: '#1B4F9C'
                      }}
                    />
                  )}
                </View>
              )
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        scrollY
        className="flex-1"
        style={{ minHeight: 0, width: '100%', boxSizing: 'border-box', overflowX: 'hidden' }}
      >
        <View
          style={{
            boxSizing: 'border-box',
            overflowX: 'hidden',
            width: '100%',
            padding: '24rpx 32rpx calc(200rpx + env(safe-area-inset-bottom))'
          }}
        >
          {active === 'income' && (
            <>
              {/* 本年累计公共收益 */}
              <View
                className="bg-white"
                style={{ padding: '32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
              >
                <View className="flex items-center justify-between">
                  <View>
                    <View className="flex items-center" style={{ gap: '12rpx' }}>
                      <MiniIcon name="trend" size={30} color="#2E9E5B" />
                      <Text style={{ fontSize: '26rpx', color: '#5A6677' }}>本年累计公共收益</Text>
                    </View>
                    <View style={{ marginTop: '12rpx' }}>
                      <Text style={{ fontSize: '52rpx', fontWeight: 700, color: '#1A2230' }}>¥29.3</Text>
                      <Text style={{ fontSize: '28rpx', fontWeight: 500, color: '#1A2230' }}>万</Text>
                    </View>
                  </View>
                  <Text
                    onClick={() => Taro.navigateTo({ url: '/pages/owner/income-detail/index' })}
                    style={{ fontSize: '26rpx', color: '#1B4F9C' }}
                  >
                    月度明细 ›
                  </Text>
                </View>
                {/* 简易柱状图（不引 recharts，纯 View） */}
                <View
                  className="flex justify-between"
                  style={{ height: '250rpx', marginTop: '24rpx', gap: '16rpx' }}
                >
                  {INCOME_MONTHLY.map((m, i) => {
                    const max = Math.max(...INCOME_MONTHLY.map((x) => x.value))
                    const isLast = i === INCOME_MONTHLY.length - 1
                    const barHeight = `${Math.round((m.value / max) * 192)}rpx`
                    return (
                      <View
                        key={m.month}
                        className="flex-1 flex flex-col items-center justify-end"
                        style={{ gap: '8rpx', height: '100%' }}
                      >
                        <View
                          style={{
                            width: '100%',
                            height: barHeight,
                            minHeight: '20rpx',
                            borderRadius: '8rpx 8rpx 0 0',
                            backgroundColor: isLast ? '#2E9E5B' : '#D9E6F8'
                          }}
                        />
                        <Text style={{ fontSize: '22rpx', color: '#8A93A2' }}>{m.month}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>

              <Text
                style={{
                  fontSize: '26rpx',
                  fontWeight: 600,
                  color: '#5A6677',
                  margin: '32rpx 8rpx 20rpx',
                  display: 'block'
                }}
              >
                收益构成
              </Text>
              {COMPOSITION.map((x) => (
                <View
                  key={x.name}
                  className="flex items-center justify-between bg-white"
                  style={{
                    boxSizing: 'border-box',
                    padding: '28rpx',
                    borderRadius: '24rpx',
                    marginBottom: '20rpx',
                    boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                  }}
                >
                  <View className="flex items-center" style={{ gap: '16rpx', minWidth: 0 }}>
                    <View
                      className="shrink-0"
                      style={{
                        width: '16rpx',
                        height: '16rpx',
                        borderRadius: '999rpx',
                        backgroundColor: x.color
                      }}
                    />
                    <Text style={{ fontSize: '28rpx', color: '#1A2230' }}>{x.name}</Text>
                  </View>
                  <Text className="shrink-0" style={{ fontSize: '28rpx', fontWeight: 600, color: '#1A2230' }}>{x.pct}</Text>
                </View>
              ))}
            </>
          )}

          {active === 'fund' && (
            <>
              {/* 维修资金账户总额（蓝色卡） */}
              <View
                style={{
                  padding: '36rpx',
                  borderRadius: '24rpx',
                  backgroundColor: '#1B4F9C'
                }}
              >
                <Text style={{ fontSize: '26rpx', color: 'rgba(255,255,255,0.8)' }}>
                  维修资金账户总额
                </Text>
                <View style={{ marginTop: '12rpx' }}>
                  <Text style={{ fontSize: '56rpx', fontWeight: 700, color: '#FFFFFF' }}>
                    ¥1,864.0
                  </Text>
                  <Text style={{ fontSize: '28rpx', fontWeight: 500, color: '#FFFFFF' }}>万</Text>
                </View>
                <View
                  className="flex"
                  style={{
                    marginTop: '32rpx',
                    paddingTop: '28rpx',
                    borderTop: '1rpx solid rgba(255,255,255,0.2)'
                  }}
                >
                  {[
                    { l: '已用', v: '418.6' },
                    { l: '在途', v: '36.2' },
                    { l: '可用', v: '1409.2' }
                  ].map((x, i) => (
                    <View
                      key={x.l}
                      className="flex-1"
                      style={{
                        borderLeft: i > 0 ? '1rpx solid rgba(255,255,255,0.2)' : 'none',
                        paddingLeft: i > 0 ? '24rpx' : 0
                      }}
                    >
                      <Text style={{ fontSize: '24rpx', color: 'rgba(255,255,255,0.75)' }}>{x.l}</Text>
                      <Text
                        style={{
                          display: 'block',
                          fontSize: '32rpx',
                          fontWeight: 700,
                          color: '#FFFFFF',
                          marginTop: '6rpx'
                        }}
                      >
                        ¥{x.v}万
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View
                className="bg-white"
                onClick={() => Taro.navigateTo({ url: '/pages/owner/fund-detail/index' })}
                style={{
                  marginTop: '24rpx',
                  padding: '28rpx',
                  borderRadius: '24rpx',
                  boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                }}
              >
                <View className="flex items-center justify-between">
                  <View className="flex items-center" style={{ gap: '16rpx' }}>
                    <MiniIcon name="link" size={30} color="#1B4F9C" />
                    <Text style={{ fontSize: '28rpx', color: '#1A2230' }}>
                      信托制双签存证流水
                    </Text>
                  </View>
                  <Text style={{ fontSize: '30rpx', color: '#8A93A2' }}>›</Text>
                </View>
              </View>

              <Text
                style={{
                  fontSize: '26rpx',
                  fontWeight: 600,
                  color: '#5A6677',
                  margin: '32rpx 8rpx 20rpx',
                  display: 'block'
                }}
              >
                近期动用记录
              </Text>
              {FUND_RECORDS.map((r) => (
                <View
                  key={r.id}
                  className="flex items-center justify-between bg-white"
                  style={{
                    padding: '28rpx',
                    borderRadius: '24rpx',
                    marginBottom: '20rpx',
                    boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                  }}
                >
                  <View className="flex-1">
                    <Text style={{ fontSize: '28rpx', color: '#1A2230', display: 'block' }}>
                      {r.title}
                    </Text>
                    <View
                      className="flex items-center"
                      style={{ gap: '16rpx', marginTop: '8rpx' }}
                    >
                      <Text style={{ fontSize: '22rpx', color: '#8A93A2' }}>{r.date}</Text>
                      <Text style={{ fontSize: '22rpx', color: '#8A93A2' }}>{r.status}</Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontSize: '30rpx',
                      fontWeight: 700,
                      color: r.amount > 0 ? '#2E9E5B' : '#D14343'
                    }}
                  >
                    {r.amount > 0 ? '+' : ''}
                    ¥{(r.amount / 10000).toFixed(2)}万
                  </Text>
                </View>
              ))}
            </>
          )}

          {(active === 'report' || active === 'accept') && (
            <View
              className="bg-white"
              style={{
                padding: '40rpx',
                borderRadius: '24rpx',
                boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
              }}
            >
              <View className="flex items-center" style={{ gap: '24rpx' }}>
                <View
                  className="flex items-center justify-center shrink-0"
                  style={{
                    width: '96rpx',
                    height: '96rpx',
                    borderRadius: '24rpx',
                    backgroundColor: '#EAF1FB'
                  }}
                >
                  <MiniIcon name={EMPTY_TABS[active].icon} size={48} color="#1B4F9C" stroke={3} />
                </View>
                <View className="flex-1">
                  <Text
                    style={{
                      display: 'block',
                      fontSize: '28rpx',
                      fontWeight: 600,
                      color: '#1A2230',
                      lineHeight: 1.4
                    }}
                  >
                    {EMPTY_TABS[active].title}
                  </Text>
                  <Text
                    style={{
                      display: 'block',
                      fontSize: '25rpx',
                      color: '#5A6677',
                      marginTop: '6rpx',
                      lineHeight: 1.45
                    }}
                  >
                    {EMPTY_TABS[active].sub}
                  </Text>
                </View>
                <Text style={{ fontSize: '34rpx', color: '#8A93A2' }}>›</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
