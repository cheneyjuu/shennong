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
      style={{ backgroundColor: '#F5F8F8', paddingBottom: '200rpx' }}
    >
      {/* 社区身份头部：把小区与房产拆成两层，避免多房产用户误将小区切换等同于投票身份切换。 */}
      <View style={{ backgroundColor: '#0D5265' }}>
        <MockStatusBar light />
        <View
          className="flex items-center justify-between"
          style={{ padding: '10rpx 32rpx 18rpx', paddingRight: capsuleRightInset }}
        >
          <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: '25rpx', fontWeight: 600 }}>
            我的社区
          </Text>
          <View
            className="motion-press motion-bell-attention relative flex items-center justify-center"
            onClick={() => Taro.navigateTo({ url: '/pages/owner/messages/index' })}
            style={{
              width: '64rpx',
              height: '64rpx',
              borderRadius: '16rpx',
              border: '1rpx solid rgba(255,255,255,0.26)',
              backgroundColor: 'rgba(255,255,255,0.08)'
            }}
          >
            <MiniIcon name="bell" size={30} color="#FFFFFF" />
          </View>
        </View>
      </View>

      <View style={{ padding: '30rpx 32rpx 28rpx', backgroundColor: '#FFFFFF', borderBottom: '1rpx solid #DCE8E7' }}>
        <View
          onClick={selectCommunity}
          className="motion-press flex items-center"
          style={{ gap: '18rpx', minWidth: 0 }}
        >
          <View
            className="flex items-center justify-center"
            style={{
              flexShrink: 0,
              width: '68rpx',
              height: '68rpx',
              borderRadius: '16rpx',
              backgroundColor: '#E5F2F0'
            }}
          >
            <MiniIcon name="building" size={34} color="#0D6570" />
          </View>
          <View className="flex flex-col flex-1" style={{ minWidth: 0 }}>
            <Text style={{ color: '#71838A', fontSize: '21rpx' }}>服务小区</Text>
            <Text
              style={{
                display: 'block',
                marginTop: '4rpx',
                color: '#16343D',
                fontSize: '40rpx',
                fontWeight: 700,
                lineHeight: 1.2,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {activeProperty ? ownerPropertyCommunity(activeProperty) : '未关联小区'}
            </Text>
          </View>
          <View className="flex items-center" style={{ flexShrink: 0, gap: '8rpx' }}>
            <Text style={{ color: '#0D6570', fontSize: '21rpx', fontWeight: 600 }}>
              {communityGroups.length > 1 ? `${communityGroups.length} 个小区` : '切换'}
            </Text>
            <MiniIcon name="chevron-down" size={25} color="#0D6570" stroke={2.4} />
          </View>
        </View>

        <View
          onClick={() => Taro.navigateTo({ url: '/pages/owner/property-list/index' })}
          className="motion-press flex items-center"
          style={{ gap: '16rpx', marginTop: '28rpx', paddingTop: '24rpx', borderTop: '1rpx solid #E4ECEB' }}
        >
          <View
            className="flex items-center justify-center"
            style={{
              flexShrink: 0,
              width: '60rpx',
              height: '60rpx',
              borderRadius: '14rpx',
              backgroundColor: '#F0F5F7'
            }}
          >
            <MiniIcon name="home" size={30} color="#345B70" />
          </View>
          <View className="flex flex-col flex-1" style={{ minWidth: 0 }}>
            <Text style={{ color: '#71838A', fontSize: '21rpx' }}>当前房产</Text>
            <Text
              style={{
                display: 'block',
                marginTop: '3rpx',
                color: '#1C3440',
                fontSize: '29rpx',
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
          <MiniIcon name="chevron-right" size={28} color="#80939A" stroke={2.2} />
        </View>
      </View>

      <View style={{ padding: '32rpx 32rpx 0' }}>
        {/* 优先处理：用一个可扫读的事务面板承接投票、公告与报修，而非三个互相竞争的卡片。 */}
        <View className="flex items-end justify-between" style={{ marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: '#19343B', fontSize: '32rpx', fontWeight: 700 }}>优先处理</Text>
            <Text style={{ display: 'block', marginTop: '3rpx', color: '#81949A', fontSize: '21rpx' }}>
              今日有 {subjects.length + unreadCount + repairPendingCount} 项需要关注
            </Text>
          </View>
          <MiniIcon name="task" size={34} color="#0D6570" />
        </View>
        <View
          className="motion-stagger motion-stagger-1 flex bg-white"
          style={{ borderRadius: '16rpx', border: '1rpx solid #DFE9E7', overflow: 'hidden' }}
        >
          {([
            { label: '待投议题', hint: '参与表决', icon: 'vote', num: subjects.length, color: '#0D6570', soft: '#E5F2F0', onClick: () => Taro.switchTab({ url: '/pages/owner/voting-list/index' }) },
            { label: '未读公告', hint: '查看通知', icon: 'megaphone', num: unreadCount, color: '#315E93', soft: '#EAF1FB', onClick: () => Taro.navigateTo({ url: '/pages/owner/messages/index' }) },
            { label: '待处理报修', hint: '跟进进度', icon: 'wrench', num: repairPendingCount, color: '#C46A1A', soft: '#FFF0DF', onClick: () => Taro.switchTab({ url: '/pages/owner/repair-list/index' }) }
          ] as { label: string; hint: string; icon: MiniIconName; num: number; color: string; soft: string; onClick: () => void }[]).map((t, i) => (
            <View
              key={t.label}
              className="motion-card flex-1 flex flex-col"
              onClick={t.onClick}
              style={{
                minWidth: 0,
                padding: '24rpx 18rpx 22rpx',
                borderLeft: i > 0 ? '1rpx solid #E6EEED' : 'none'
              }}
            >
              <View
                className="flex items-center justify-center"
                style={{ width: '52rpx', height: '52rpx', borderRadius: '12rpx', backgroundColor: t.soft }}
              >
                <MiniIcon name={t.icon} size={27} color={t.color} />
              </View>
              <Text style={{ marginTop: '18rpx', color: '#19343B', fontSize: '38rpx', fontWeight: 700 }}>
                {t.num}
              </Text>
              <Text style={{ marginTop: '2rpx', color: '#435D65', fontSize: '23rpx', fontWeight: 600 }}>
                {t.label}
              </Text>
              <Text style={{ marginTop: '2rpx', color: '#90A0A4', fontSize: '19rpx' }}>{t.hint}</Text>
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
              padding: '24rpx 22rpx',
              border: '1rpx solid #F0DEBA',
              borderLeft: '6rpx solid #D47B20',
              borderRadius: '16rpx',
              backgroundColor: '#FFF8E9'
            }}
          >
            <View className="flex items-center" style={{ gap: '16rpx' }}>
              <View
                className="flex items-center justify-center"
                style={{ flexShrink: 0, width: '56rpx', height: '56rpx', borderRadius: '12rpx', backgroundColor: '#FBE8C7' }}
              >
                <MiniIcon name="shield" size={30} color="#C46A1A" />
              </View>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text
                  style={{ fontSize: '26rpx', fontWeight: 700, color: '#7C4913', display: 'block' }}
                >
                  完成 L3 刷脸认证，解锁重大决议投票
                </Text>
                <Text
                  style={{ fontSize: '22rpx', color: '#9B6B35', marginTop: '4rpx', display: 'block' }}
                >
                  当前为 L{authLevel}，电梯更换议案需 L3 才能投票
                </Text>
              </View>
              <View className="flex items-center" style={{ flexShrink: 0, gap: '4rpx' }}>
                <Text style={{ fontSize: '22rpx', color: '#A96116', fontWeight: 600 }}>去认证</Text>
                <MiniIcon name="chevron-right" size={22} color="#A96116" stroke={2.5} />
              </View>
            </View>
          </View>
        )}

        {/* 账户概览：以同一信息面板呈现与当前房产有关的资金数据。 */}
        <View className="flex items-end justify-between" style={{ marginTop: '40rpx', marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: '#19343B', fontSize: '32rpx', fontWeight: 700 }}>账户概览</Text>
            <Text style={{ display: 'block', marginTop: '3rpx', color: '#81949A', fontSize: '21rpx' }}>
              当前房产的资金与公共收益
            </Text>
          </View>
          <MiniIcon name="wallet" size={34} color="#315E93" />
        </View>
        <View
          className="motion-card flex bg-white"
          style={{ borderRadius: '16rpx', border: '1rpx solid #DFE9E7', overflow: 'hidden' }}
        >
          <View
            className="motion-press flex-1"
            style={{ minWidth: 0, padding: '26rpx 22rpx 24rpx', borderRight: '1rpx solid #E6EEED' }}
            onClick={() => Taro.navigateTo({ url: '/pages/owner/fund-detail/index' })}
          >
            <View className="flex items-center" style={{ gap: '10rpx' }}>
              <MiniIcon name="wallet" size={27} color="#315E93" />
              <Text style={{ fontSize: '23rpx', color: '#536D76' }}>维修资金余额</Text>
            </View>
            <View style={{ marginTop: '18rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#19343B' }}>¥1,864</Text>
              <Text style={{ fontSize: '24rpx', fontWeight: 600, color: '#19343B' }}>.0万</Text>
            </View>
            <Text style={{ fontSize: '20rpx', color: '#8B9BA0', marginTop: '5rpx', display: 'block' }}>
              账户总额 · 脱敏展示
            </Text>
          </View>
          <View
            className="motion-press flex-1"
            style={{ minWidth: 0, padding: '26rpx 22rpx 24rpx' }}
            onClick={() => Taro.navigateTo({ url: '/pages/owner/income-detail/index' })}
          >
            <View className="flex items-center" style={{ gap: '10rpx' }}>
              <MiniIcon name="trend" size={27} color="#18845A" />
              <Text style={{ fontSize: '23rpx', color: '#536D76' }}>本月公共收益</Text>
            </View>
            <View style={{ marginTop: '18rpx' }}>
              <Text style={{ fontSize: '38rpx', fontWeight: 700, color: '#18845A' }}>¥6.2</Text>
              <Text style={{ fontSize: '24rpx', fontWeight: 600, color: '#18845A' }}>万</Text>
            </View>
            <Text style={{ fontSize: '20rpx', color: '#8B9BA0', marginTop: '5rpx', display: 'block' }}>
              较上月 +14.8%
            </Text>
          </View>
        </View>

        {/* 社区议事：列表直接呈现可参与事项，避免横滑后遗漏仍在投票的议题。 */}
        <View className="flex items-end justify-between" style={{ marginTop: '40rpx', marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: '#19343B', fontSize: '32rpx', fontWeight: 700 }}>社区议事</Text>
            <Text style={{ display: 'block', marginTop: '3rpx', color: '#81949A', fontSize: '21rpx' }}>
              需要您参与的公开表决
            </Text>
          </View>
          <View
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
            className="motion-press flex items-center"
            style={{ gap: '4rpx', padding: '8rpx 0 8rpx 18rpx' }}
          >
            <Text style={{ fontSize: '23rpx', color: '#0D6570', fontWeight: 600 }}>全部议题</Text>
            <MiniIcon name="chevron-right" size={22} color="#0D6570" stroke={2.4} />
          </View>
        </View>
        {loading ? (
          <View style={{ padding: '40rpx 0' }}>
            <Text style={{ color: '#8A9A9F', display: 'block', textAlign: 'center' }}>加载中…</Text>
          </View>
        ) : subjects.length === 0 ? (
          <View
            className="bg-white flex flex-col items-center"
            style={{ padding: '48rpx 0', border: '1rpx solid #DFE9E7', borderRadius: '16rpx' }}
          >
            <MiniIcon name="vote" size={42} color="#AABBC0" />
            <Text style={{ marginTop: '12rpx', color: '#82949A', fontSize: '24rpx' }}>当前小区暂无投票中的议题</Text>
          </View>
        ) : (
          <View
            className="bg-white"
            style={{ border: '1rpx solid #DFE9E7', borderRadius: '16rpx', overflow: 'hidden' }}
          >
            {subjects.map((s, index) => {
              const meta = TYPE_META[s.subjectType]
              return (
                <View
                  key={s.subjectId}
                  onClick={() => Taro.navigateTo({ url: subjectDetailUrl(s) })}
                  className="motion-card"
                  style={{
                    padding: '26rpx 24rpx',
                    borderTop: index > 0 ? '1rpx solid #E6EEED' : 'none'
                  }}
                >
                  <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <View
                        className="flex items-center"
                        style={{ alignSelf: 'flex-start', padding: '4rpx 12rpx', borderRadius: '8rpx', backgroundColor: meta.soft }}
                      >
                        <Text style={{ fontSize: '20rpx', color: meta.color, fontWeight: 700 }}>{meta.label}</Text>
                      </View>
                      <Text
                        style={{
                          fontSize: '28rpx',
                          fontWeight: 600,
                          color: '#19343B',
                          marginTop: '14rpx',
                          lineHeight: 1.45,
                          display: 'block'
                        }}
                      >
                        {s.title}
                      </Text>
                    </View>
                    <MiniIcon name="chevron-right" size={26} color="#90A0A4" stroke={2.2} />
                  </View>
                  <View className="flex items-center justify-between" style={{ marginTop: '18rpx' }}>
                    <View className="flex items-center" style={{ gap: '6rpx' }}>
                      <MiniIcon name="clock" size={22} color="#C46A1A" stroke={2} />
                      <Text style={{ fontSize: '21rpx', color: '#A95B17' }}>{fmtDeadline(s.voteEndAt)}</Text>
                    </View>
                    <Text style={{ fontSize: '21rpx', color: '#0D6570', fontWeight: 600 }}>查看议题</Text>
                  </View>
                </View>
              )
            })}
          </View>
        )}

        {/* 小区动态：以时间线保留公开过程的可追溯性。 */}
        <View className="flex items-end justify-between" style={{ marginTop: '40rpx', marginBottom: '16rpx' }}>
          <View>
            <Text style={{ color: '#19343B', fontSize: '32rpx', fontWeight: 700 }}>小区动态</Text>
            <Text style={{ display: 'block', marginTop: '3rpx', color: '#81949A', fontSize: '21rpx' }}>
              最近公开的社区事项
            </Text>
          </View>
          <MiniIcon name="megaphone" size={34} color="#315E93" />
        </View>
        <View
          className="bg-white"
          style={{ padding: '8rpx 24rpx', border: '1rpx solid #DFE9E7', borderRadius: '16rpx' }}
        >
          {[
            { color: '#2E9E5B', title: '「车库防水维修」议案已结算', time: '今天 09:12', tag: '议题结算' },
            { color: '#1B4F9C', title: '业委会发布：电梯错峰施工安排', time: '昨天 16:40', tag: '公告' },
            { color: '#0E9DA8', title: '「监控升级方案」进入公示期', time: '6-22 10:00', tag: '公示' },
            { color: '#E08A1E', title: '「电梯更换」重大决议开始投票', time: '6-18 20:00', tag: '议题' }
          ].map((tl, i, arr) => (
            <View key={tl.title} className="flex" style={{ gap: '16rpx', padding: '22rpx 0' }}>
              <View className="flex flex-col items-center">
                <View
                  className="flex items-center justify-center"
                  style={{
                    width: '46rpx',
                    height: '46rpx',
                    borderRadius: '14rpx',
                    backgroundColor: `${tl.color}16`
                  }}
                >
                  <View
                    style={{ width: '12rpx', height: '12rpx', borderRadius: '999rpx', backgroundColor: tl.color }}
                  />
                </View>
                {i < arr.length - 1 && (
                  <View style={{ width: '2rpx', flex: 1, backgroundColor: '#E3EBEA', marginTop: '8rpx' }} />
                )}
              </View>
              <View className="flex-1" style={{ paddingBottom: '8rpx' }}>
                <Text style={{ fontSize: '25rpx', color: '#263E46', lineHeight: 1.45, display: 'block' }}>
                  {tl.title}
                </Text>
                <View className="flex items-center" style={{ gap: '16rpx', marginTop: '8rpx' }}>
                  <View
                    style={{
                      padding: '2rpx 10rpx',
                      borderRadius: '6rpx',
                      backgroundColor: `${tl.color}14`
                    }}
                  >
                    <Text style={{ fontSize: '19rpx', color: tl.color, fontWeight: 600 }}>{tl.tag}</Text>
                  </View>
                  <Text style={{ fontSize: '19rpx', color: '#8B9BA0' }}>{tl.time}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View
          className="flex items-center justify-center"
          style={{ gap: '12rpx', marginTop: '34rpx', marginBottom: '48rpx' }}
        >
          <MiniIcon name="file" size={22} color="#8B9BA0" stroke={2} />
          <Text style={{ fontSize: '19rpx', color: '#8B9BA0' }}>盘古·业主自治 · 数据司法链存证</Text>
        </View>
      </View>
    </ScrollView>
  )
}
