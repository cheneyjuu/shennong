import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listOwnerSubjects, type OwnerSubject } from '@/lib/owner-voting'
import { listMyProperties, type OwnerProperty } from '@/lib/owner-properties'
import { isRepairClosed, listMyRepairs } from '@/lib/repair'

/* ─── 议题类型 token（对齐设计稿 topicTypeMeta） ─── */
const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA' },
  ELECTION: { label: '选举', color: '#0E9DA8', soft: '#E2F4F5' }
} as const

function fmtDeadline(iso: string | null): string {
  if (!iso) return '未设置'
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return '已截止'
  const d = Math.floor(ms / 86400000)
  if (d >= 1) return `剩 ${d} 天`
  const h = Math.floor(ms / 3600000)
  return h >= 1 ? `剩 ${h} 小时` : '不到 1 小时'
}

/**
 * 业主首页——对齐 shennong 设计稿 Home.tsx。
 *
 * 布局：
 * 1. 蓝色头部：小区名 + 楼栋房号（点击切房产）+ 消息铃铛
 * 2. 待办卡片（三列：待投议题 / 未读公告 / 待处理报修）
 * 3. 未实名提示（authLevel<3 时显示橙色卡）
 * 4. 关键指标双列（维修资金 / 本月公共收益）
 * 5. 正在进行的议题（横滑卡片）
 * 6. 我的小区动态（timeline）
 *
 * 公告/动态仍按设计稿展示占位数据；报修入口已接入后端真实工单。
 */
export default function OwnerHome() {
  const user = useStore((s) => s.user)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const activeOpid = useStore((s) => s.activeOpid)
  const [subjects, setSubjects] = useState<OwnerSubject[]>([])
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [repairPendingCount, setRepairPendingCount] = useState(0)
  const [loading, setLoading] = useState(true)

  async function reload() {
    try {
      const [subs, props, repairs] = await Promise.all([
        listOwnerSubjects({ status: 'VOTING', size: 5 }),
        listMyProperties(),
        listMyRepairs()
      ])
      setSubjects(subs)
      setProperties(props)
      setRepairPendingCount(
        repairs.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length
      )
      if (activeOpid == null && props.length > 0) {
        setActiveOpid(props[0].opid)
      }
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  usePullDownRefresh(async () => {
    await reload()
    Taro.stopPullDownRefresh()
  })

  const activeProperty = properties.find((p) => p.opid === activeOpid) ?? properties[0]
  const authLevel = user?.auth_level ?? 1
  const unreadCount = 2 // mock：公告未读数（后端无公告模块）

  return (
    <ScrollView
      scrollY
      className="min-h-screen"
      style={{ backgroundColor: '#F4F6FA', paddingBottom: '200rpx' }}
    >
      {/* 蓝色头部 */}
      <View style={{ backgroundColor: '#1B4F9C', paddingBottom: '32rpx' }}>
        <View
          className="flex items-center justify-between"
          style={{ padding: '24rpx 32rpx 0' }}
        >
          <View
            onClick={() => Taro.navigateTo({ url: '/pages/owner/property-list/index' })}
            className="flex flex-col"
          >
            <Text style={{ fontSize: '22rpx', color: 'rgba(255,255,255,0.7)' }}>
              盘古·和畅雅苑
            </Text>
            <View className="flex items-center" style={{ gap: '8rpx', marginTop: '4rpx' }}>
              <Text style={{ color: '#FFFFFF', fontSize: '32rpx', fontWeight: 600 }}>
                {activeProperty
                  ? `楼栋 #${activeProperty.buildingId} · ${activeProperty.roomId} 室`
                  : '未关联房产'}
              </Text>
              <Text style={{ color: '#FFFFFF', fontSize: '24rpx' }}>▾</Text>
            </View>
          </View>
          <View
            className="relative flex items-center justify-center"
            onClick={() => Taro.showToast({ title: '消息中心敬请期待', icon: 'none' })}
            style={{
              width: '76rpx',
              height: '76rpx',
              borderRadius: '999rpx',
              backgroundColor: 'rgba(255,255,255,0.14)'
            }}
          >
            <Text style={{ fontSize: '32rpx', color: '#FFFFFF' }}>🔔</Text>
            {unreadCount > 0 && (
              <View
                className="absolute flex items-center justify-center"
                style={{
                  top: '8rpx',
                  right: '8rpx',
                  minWidth: '32rpx',
                  height: '32rpx',
                  padding: '0 8rpx',
                  borderRadius: '999rpx',
                  backgroundColor: '#D14343'
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: '20rpx', fontWeight: 700 }}>
                  {unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={{ padding: '0 32rpx', marginTop: '-16rpx' }}>
        {/* 待办卡片 */}
        <View
          className="flex bg-white"
          style={{ borderRadius: '24rpx', padding: '8rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
        >
          {[
            { label: '待投议题', num: subjects.length, color: '#1B4F9C', onClick: () => Taro.switchTab({ url: '/pages/owner/voting-list/index' }) },
            { label: '未读公告', num: unreadCount, color: '#0E9DA8', onClick: () => Taro.showToast({ title: '公告中心敬请期待', icon: 'none' }) },
            { label: '待处理报修', num: repairPendingCount, color: '#E08A1E', onClick: () => Taro.navigateTo({ url: '/pages/owner/repair-list/index' }) }
          ].map((t, i) => (
            <View
              key={t.label}
              className="flex-1 flex flex-col items-center"
              onClick={t.onClick}
              style={{
                padding: '28rpx 0',
                borderLeft: i > 0 ? '1rpx solid #ECEEF2' : 'none'
              }}
            >
              <View className="flex items-center" style={{ gap: '12rpx' }}>
                <Text style={{ fontSize: '40rpx', fontWeight: 700, color: '#1A2230' }}>
                  {t.num}
                </Text>
              </View>
              <Text style={{ fontSize: '24rpx', color: '#5A6677', marginTop: '8rpx' }}>
                {t.label}
              </Text>
            </View>
          ))}
        </View>

        {/* 未实名提示 */}
        {authLevel < 3 && (
          <View
            onClick={() => Taro.navigateTo({ url: '/pages/auth/auth-l3-face/index' })}
            style={{
              marginTop: '24rpx',
              padding: '28rpx',
              borderRadius: '24rpx',
              backgroundColor: '#FBF1E2'
            }}
          >
            <View className="flex items-center" style={{ gap: '20rpx' }}>
              <Text style={{ fontSize: '36rpx' }}>🔐</Text>
              <View className="flex-1">
                <Text
                  style={{ fontSize: '26rpx', fontWeight: 600, color: '#9A5B12', display: 'block' }}
                >
                  完成 L3 刷脸认证，解锁重大决议投票
                </Text>
                <Text
                  style={{ fontSize: '24rpx', color: '#B07A33', marginTop: '4rpx', display: 'block' }}
                >
                  当前为 L{authLevel}，电梯更换议案需 L3 才能投票
                </Text>
              </View>
              <Text style={{ fontSize: '26rpx', color: '#E08A1E' }}>去认证 ›</Text>
            </View>
          </View>
        )}

        {/* 关键指标双列 */}
        <View className="flex" style={{ gap: '24rpx', marginTop: '24rpx' }}>
          <View
            className="flex-1 bg-white"
            style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
            onClick={() => Taro.showToast({ title: '维修资金明细敬请期待', icon: 'none' })}
          >
            <View className="flex items-center" style={{ gap: '12rpx' }}>
              <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>💰 维修资金余额</Text>
            </View>
            <View style={{ marginTop: '16rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#1A2230' }}>¥1,864</Text>
              <Text style={{ fontSize: '26rpx', fontWeight: 500, color: '#1A2230' }}>.0万</Text>
            </View>
            <Text style={{ fontSize: '22rpx', color: '#8A93A2', marginTop: '4rpx', display: 'block' }}>
              账户总额 · 脱敏展示
            </Text>
          </View>
          <View
            className="flex-1 bg-white"
            style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
            onClick={() => Taro.showToast({ title: '公共收益明细敬请期待', icon: 'none' })}
          >
            <View className="flex items-center" style={{ gap: '12rpx' }}>
              <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>📈 本月公共收益</Text>
            </View>
            <View style={{ marginTop: '16rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#2E9E5B' }}>¥6.2</Text>
              <Text style={{ fontSize: '26rpx', fontWeight: 500, color: '#2E9E5B' }}>万</Text>
            </View>
            <Text style={{ fontSize: '22rpx', color: '#8A93A2', marginTop: '4rpx', display: 'block' }}>
              较上月 +14.8%
            </Text>
          </View>
        </View>

        {/* 正在进行的议题（横滑） */}
        <View
          className="flex items-center justify-between"
          style={{ marginTop: '40rpx', marginBottom: '16rpx' }}
        >
          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
            正在进行的议题
          </Text>
          <Text
            style={{ fontSize: '26rpx', color: '#1B4F9C' }}
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
          >
            全部 ›
          </Text>
        </View>
        {loading ? (
          <View style={{ padding: '40rpx 0' }}>
            <Text style={{ color: '#8A93A2', display: 'block', textAlign: 'center' }}>加载中…</Text>
          </View>
        ) : subjects.length === 0 ? (
          <View
            className="bg-white text-center"
            style={{ padding: '48rpx 0', borderRadius: '24rpx' }}
          >
            <Text style={{ color: '#8A93A2' }}>当前小区暂无投票中的议题</Text>
          </View>
        ) : (
          <ScrollView scrollX style={{ whiteSpace: 'nowrap' }} enableFlex>
            <View className="flex" style={{ gap: '24rpx', paddingBottom: '12rpx' }}>
              {subjects.map((s) => {
                const meta = TYPE_META[s.subjectType]
                return (
                  <View
                    key={s.subjectId}
                    onClick={() => Taro.navigateTo({ url: `/pages/owner/voting-detail/index?id=${s.subjectId}` })}
                    className="bg-white"
                    style={{
                      width: '500rpx',
                      flexShrink: 0,
                      padding: '28rpx',
                      borderRadius: '24rpx',
                      boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                    }}
                  >
                    <View className="flex items-start justify-between" style={{ gap: '16rpx' }}>
                      <View
                        style={{
                          padding: '4rpx 16rpx',
                          borderRadius: '8rpx',
                          backgroundColor: meta.soft
                        }}
                      >
                        <Text style={{ fontSize: '22rpx', color: meta.color, fontWeight: 600 }}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={{
                        fontSize: '28rpx',
                        fontWeight: 600,
                        color: '#1A2230',
                        marginTop: '16rpx',
                        lineHeight: 1.45,
                        display: 'block'
                      }}
                    >
                      {s.title}
                    </Text>
                    <View
                      className="flex items-center justify-between"
                      style={{ marginTop: '16rpx' }}
                    >
                      <Text style={{ fontSize: '22rpx', color: '#E08A1E' }}>
                        ⏰ {fmtDeadline(s.voteEndAt)}
                      </Text>
                      <Text style={{ fontSize: '24rpx', color: '#1B4F9C', fontWeight: 600 }}>
                        去投票 ›
                      </Text>
                    </View>
                  </View>
                )
              })}
            </View>
          </ScrollView>
        )}

        {/* 小区动态 timeline */}
        <View style={{ marginTop: '40rpx', marginBottom: '16rpx' }}>
          <Text style={{ fontSize: '30rpx', fontWeight: 600, color: '#1A2230' }}>
            我的小区动态
          </Text>
        </View>
        <View
          className="bg-white"
          style={{ padding: '12rpx 32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
        >
          {[
            { color: '#2E9E5B', title: '「车库防水维修」议案已结算', time: '今天 09:12', tag: '议题结算' },
            { color: '#1B4F9C', title: '业委会发布：电梯错峰施工安排', time: '昨天 16:40', tag: '公告' },
            { color: '#0E9DA8', title: '「监控升级方案」进入公示期', time: '6-22 10:00', tag: '公示' },
            { color: '#E08A1E', title: '「电梯更换」重大决议开始投票', time: '6-18 20:00', tag: '议题' }
          ].map((tl, i, arr) => (
            <View key={tl.title} className="flex" style={{ gap: '20rpx', padding: '20rpx 0' }}>
              <View className="flex flex-col items-center">
                <View
                  className="flex items-center justify-center"
                  style={{
                    width: '56rpx',
                    height: '56rpx',
                    borderRadius: '999rpx',
                    backgroundColor: `${tl.color}1A`
                  }}
                >
                  <View
                    style={{ width: '16rpx', height: '16rpx', borderRadius: '999rpx', backgroundColor: tl.color }}
                  />
                </View>
                {i < arr.length - 1 && (
                  <View style={{ width: '2rpx', flex: 1, backgroundColor: '#ECEEF2', marginTop: '8rpx' }} />
                )}
              </View>
              <View className="flex-1" style={{ paddingBottom: '8rpx' }}>
                <Text style={{ fontSize: '26rpx', color: '#1A2230', lineHeight: 1.4, display: 'block' }}>
                  {tl.title}
                </Text>
                <View className="flex items-center" style={{ gap: '16rpx', marginTop: '8rpx' }}>
                  <View
                    style={{
                      padding: '2rpx 12rpx',
                      borderRadius: '6rpx',
                      backgroundColor: `${tl.color}14`
                    }}
                  >
                    <Text style={{ fontSize: '20rpx', color: tl.color }}>{tl.tag}</Text>
                  </View>
                  <Text style={{ fontSize: '20rpx', color: '#8A93A2' }}>{tl.time}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View
          className="flex items-center justify-center"
          style={{ gap: '12rpx', marginTop: '32rpx', marginBottom: '48rpx' }}
        >
          <Text style={{ fontSize: '20rpx', color: '#8A93A2' }}>
            🔗 盘古·业主自治 · 数据司法链存证
          </Text>
        </View>
      </View>
    </ScrollView>
  )
}
