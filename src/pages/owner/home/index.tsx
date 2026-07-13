// 关联业务：业主从首页快速进入议事、报修、账务和认证流程，优先呈现当前需要处理的社区事务。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listOwnerSubjects, type OwnerSubject } from '@/lib/owner-voting'
import {
  listMyProperties,
  ownerPropertyCommunity,
  ownerPropertyTitle,
  type OwnerProperty
} from '@/lib/owner-properties'
import { isRepairClosed, listMyRepairs } from '@/lib/repair'
import MockStatusBar, { getMiniProgramCapsuleRightInset } from '@/components/common/MockStatusBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

/* ─── 议题类型 token（对齐设计稿 topicTypeMeta） ─── */
const TYPE_META = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA' },
  ELECTION: { label: '业委会选举', color: '#0E9DA8', soft: '#E2F4F5' }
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

function subjectDetailUrl(subject: OwnerSubject): string {
  return subject.subjectType === 'ELECTION'
    ? `/pages/owner/election/index?id=${subject.subjectId}`
    : `/pages/owner/voting-detail/index?id=${subject.subjectId}`
}

/** 首页小区选择只负责定位候选房产，最终身份仍由房产专有面积对应的 opid 确认。 */
interface CommunityGroup {
  tenantId: number
  name: string
  properties: OwnerProperty[]
}

function groupPropertiesByCommunity(properties: OwnerProperty[]): CommunityGroup[] {
  const groups = new Map<number, CommunityGroup>()

  properties.forEach((property) => {
    const existing = groups.get(property.tenantId)
    if (existing) {
      existing.properties.push(property)
      return
    }

    groups.set(property.tenantId, {
      tenantId: property.tenantId,
      name: ownerPropertyCommunity(property),
      properties: [property]
    })
  })

  return [...groups.values()]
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
  const communityGroups = groupPropertiesByCommunity(properties)
  const authLevel = user?.auth_level ?? 1
  const unreadCount = 2 // mock：公告未读数（后端无公告模块）
  const capsuleRightInset = getMiniProgramCapsuleRightInset()

  async function selectCommunity() {
    if (communityGroups.length <= 1) {
      Taro.navigateTo({ url: '/pages/owner/property-list/index' })
      return
    }

    try {
      const { tapIndex } = await Taro.showActionSheet({
        itemList: communityGroups.map((group) => `${group.name} · ${group.properties.length} 套房产`)
      })
      const selectedGroup = communityGroups[tapIndex]

      if (!selectedGroup) return

      if (selectedGroup.properties.length === 1) {
        setActiveOpid(selectedGroup.properties[0].opid)
        Taro.showToast({ title: `已切换至${selectedGroup.name}`, icon: 'success' })
        return
      }

      Taro.navigateTo({
        url: `/pages/owner/property-list/index?tenantId=${selectedGroup.tenantId}`
      })
    } catch {
      // 用户主动关闭小区选择面板时无需额外提示。
    }
  }

  return (
    <ScrollView
      scrollY
      className="min-h-screen motion-screen-enter"
      style={{ backgroundColor: '#F4F6FA', paddingBottom: '200rpx' }}
    >
      {/* 蓝色头部 */}
      <View style={{ backgroundColor: '#1B4F9C', paddingBottom: '48rpx' }}>
        <MockStatusBar light />
        <View
          className="flex items-start justify-between"
          style={{ padding: '18rpx 32rpx 0', paddingRight: capsuleRightInset }}
        >
          <View className="flex flex-col flex-1" style={{ minWidth: 0 }}>
            <Text style={{ fontSize: '22rpx', color: 'rgba(255,255,255,0.7)' }}>当前小区</Text>
            <View
              onClick={selectCommunity}
              className="motion-press flex items-center"
              style={{ gap: '10rpx', marginTop: '8rpx', minWidth: 0 }}
            >
              <Text
                className="flex-1"
                style={{
                  minWidth: 0,
                  color: '#FFFFFF',
                  fontSize: '42rpx',
                  fontWeight: 700,
                  lineHeight: 1.2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {activeProperty ? ownerPropertyCommunity(activeProperty) : '未关联小区'}
              </Text>
              {communityGroups.length > 1 && (
                <Text
                  style={{
                    flexShrink: 0,
                    padding: '5rpx 10rpx',
                    borderRadius: '10rpx',
                    color: '#DCEAFF',
                    fontSize: '20rpx',
                    backgroundColor: 'rgba(255,255,255,0.14)'
                  }}
                >
                  {communityGroups.length} 个小区
                </Text>
              )}
              <MiniIcon name="chevron-down" size={28} color="#FFFFFF" stroke={2.4} />
            </View>
            <View
              onClick={() => Taro.navigateTo({ url: '/pages/owner/property-list/index' })}
              className="motion-press flex items-center"
              style={{
                gap: '14rpx',
                marginTop: '24rpx',
                paddingTop: '22rpx',
                borderTop: '1rpx solid rgba(255,255,255,0.22)'
              }}
            >
              <View
                className="flex items-center justify-center"
                style={{
                  flexShrink: 0,
                  width: '56rpx',
                  height: '56rpx',
                  borderRadius: '14rpx',
                  backgroundColor: 'rgba(255,255,255,0.14)'
                }}
              >
                <MiniIcon name="home" size={28} color="#FFFFFF" />
              </View>
              <View className="flex flex-col flex-1" style={{ minWidth: 0 }}>
                <Text style={{ fontSize: '20rpx', color: 'rgba(255,255,255,0.66)' }}>当前房产</Text>
                <Text
                  style={{
                    marginTop: '3rpx',
                    color: '#FFFFFF',
                    fontSize: '30rpx',
                    fontWeight: 600,
                    lineHeight: 1.3,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {activeProperty ? ownerPropertyTitle(activeProperty) : '未关联房产'}
                </Text>
              </View>
              <MiniIcon name="chevron-right" size={28} color="rgba(255,255,255,0.82)" stroke={2} />
            </View>
          </View>
          <View
            className="motion-press motion-bell-attention relative flex items-center justify-center"
            onClick={() => Taro.navigateTo({ url: '/pages/owner/messages/index' })}
            style={{
              flexShrink: 0,
              marginLeft: '18rpx',
              marginTop: '30rpx',
              width: '76rpx',
              height: '76rpx',
              borderRadius: '999rpx',
              backgroundColor: 'rgba(255,255,255,0.14)'
            }}
          >
            <MiniIcon name="bell" size={34} color="#FFFFFF" />
          </View>
        </View>
      </View>

      <View style={{ padding: '0 32rpx', marginTop: '-16rpx' }}>
        {/* 待办卡片 */}
        <View
          className="motion-stagger motion-stagger-1 flex bg-white"
          style={{ borderRadius: '24rpx', padding: '8rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
        >
          {([
            { label: '待投议题', icon: 'vote', num: subjects.length, color: '#1B4F9C', onClick: () => Taro.switchTab({ url: '/pages/owner/voting-list/index' }) },
            { label: '未读公告', icon: 'megaphone', num: unreadCount, color: '#0E9DA8', onClick: () => Taro.navigateTo({ url: '/pages/owner/messages/index' }) },
            { label: '待处理报修', icon: 'wrench', num: repairPendingCount, color: '#E08A1E', onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' }) }
          ] as { label: string; icon: MiniIconName; num: number; color: string; onClick: () => void }[]).map((t, i) => (
            <View
              key={t.label}
              className="motion-card flex-1 flex flex-col items-center"
              onClick={t.onClick}
              style={{
                padding: '28rpx 0',
                borderLeft: i > 0 ? '1rpx solid #ECEEF2' : 'none'
              }}
            >
              <View className="flex items-center" style={{ gap: '10rpx' }}>
                <MiniIcon name={t.icon} size={34} color={t.color} />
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
            onClick={() => Taro.navigateTo({ url: '/pages/auth/auth-overview/index' })}
            className="motion-card motion-stagger motion-stagger-2"
            style={{
              marginTop: '24rpx',
              padding: '28rpx',
              borderRadius: '24rpx',
              backgroundColor: '#FBF1E2'
            }}
          >
            <View className="flex items-center" style={{ gap: '20rpx' }}>
              <MiniIcon name="shield" size={36} color="#E08A1E" />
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
            className="motion-card flex-1 bg-white"
            style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
            onClick={() => Taro.navigateTo({ url: '/pages/owner/fund-detail/index' })}
          >
            <View className="flex items-center" style={{ gap: '12rpx' }}>
              <MiniIcon name="wallet" size={28} color="#1B4F9C" />
              <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>维修资金余额</Text>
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
            className="motion-card flex-1 bg-white"
            style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
            onClick={() => Taro.navigateTo({ url: '/pages/owner/income-detail/index' })}
          >
            <View className="flex items-center" style={{ gap: '12rpx' }}>
              <MiniIcon name="trend" size={28} color="#2E9E5B" />
              <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>本月公共收益</Text>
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
            className="motion-press"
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
                    onClick={() => Taro.navigateTo({ url: subjectDetailUrl(s) })}
                    className="motion-card bg-white"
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
                      <View className="flex items-center" style={{ gap: '6rpx' }}>
                        <MiniIcon name="clock" size={22} color="#E08A1E" stroke={2} />
                        <Text style={{ fontSize: '22rpx', color: '#E08A1E' }}>{fmtDeadline(s.voteEndAt)}</Text>
                      </View>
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
          <MiniIcon name="file" size={24} color="#8A93A2" stroke={2} />
          <Text style={{ fontSize: '20rpx', color: '#8A93A2' }}>盘古·业主自治 · 数据司法链存证</Text>
        </View>
      </View>
    </ScrollView>
  )
}
