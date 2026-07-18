/**
 * 关联业务：普通公开议题的业主查看与线上表决页面。
 *
 * 业主大会的书面征求意见和纸质投票不在本页办理；识别到业主大会表决包后，
 * 页面会跳转至已发布材料的只读披露页。
 */
import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import useStore from '@/lib/store'
import { getOwnerSubject, type OwnerSubject, type VoteChoice } from '@/lib/owner-voting'
import { getSubjectProgress, type SubjectProgress } from '@/lib/voting-progress'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'

/* ─── 设计稿 tokens ─── */
const COLOR = {
  ink: '#1A2230',
  gray: '#5A6677',
  grayLight: '#8A93A2',
  line: '#ECEEF2',
  bg: '#F4F6FA',
  blue: '#1B4F9C',
  blueSoft: '#EAF1FB',
  green: '#2E9E5B',
  greenSoft: '#E6F4EC',
  red: '#D14343',
  redSoft: '#FBEAEA',
  teal: '#0E9DA8',
  amber: '#E08A1E'
}

const TYPE_META = {
  GENERAL: { label: '一般决议', color: COLOR.blue, soft: COLOR.blueSoft },
  MAJOR: { label: '重大决议', color: COLOR.red, soft: COLOR.redSoft },
  ELECTION: { label: '业委会选举', color: COLOR.teal, soft: '#E2F4F5' }
} as const

const CHOICE_OPTIONS: { key: VoteChoice; label: string; icon: MiniIconName; color: string }[] = [
  { key: 'SUPPORT', label: '赞成', icon: 'thumb-up', color: COLOR.green },
  { key: 'AGAINST', label: '反对', icon: 'thumb-down', color: COLOR.red },
  { key: 'ABSTAIN', label: '弃权', icon: 'minus-circle', color: COLOR.gray }
]

const THRESHOLD_PCT = 66.7

/* 距截止「N天 N小时」格式 */
function fmtCountdown(iso: string | null): { text: string; urgent: boolean } {
  if (!iso) return { text: '未设置', urgent: false }
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return { text: '已截止', urgent: true }
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  const urgent = days <= 2
  if (days >= 1) return { text: `${days} 天 ${hours} 小时`, urgent }
  const mins = Math.floor((ms % 3600000) / 60000)
  return { text: `${hours} 小时 ${mins} 分`, urgent: true }
}

/**
 * 议题详情页 —— 对齐 shennong 设计稿 TopicDetail.tsx。
 *
 * 核心要点：
 * - 顶部白卡：类型徽章 + 状态文字（公示中/核算中/法定通过/未通过）+ 标题 + 发起方/发布时间
 * - 重大决议提示卡：红软底 + 民法典 278 条文案
 * - 双过半进度：ThresholdBar 横条 + 橙色 2/3 门槛线 + 「橙线为法定 2/3 (66.7%) 门槛」legend
 * - 结算结果横幅
 * - 议案正文
 * - 底部投票面板（仅 VOTING 且未投）：表决房产蓝底 chip + 三选项 icon+label + 主按钮
 * - 不满足条件 → LockSheet 底部 Sheet 弹层（取代 toast），引导 L2/L3 认证
 *
 * 业主大会不复用本页：当前业务仅支持书面征求意见和纸质投票，识别到
 * 业主大会表决包后直接跳转到只读披露页。
 */
export default function VotingDetail() {
  const router = useRouter()
  const subjectId = Number(router.params.id)
  const user = useStore((s) => s.user)
  const activeOpid = useStore((s) => s.activeOpid)
  const voteDraft = useStore((s) => s.voteDraft)
  const saveVoteDraft = useStore((s) => s.saveVoteDraft)

  const [subject, setSubject] = useState<OwnerSubject | null>(null)
  const [progress, setProgress] = useState<SubjectProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [choice, setChoice] = useState<VoteChoice | null>(
    voteDraft?.subjectId === subjectId ? voteDraft.choice : null
  )
  // 不满足条件 LockSheet
  const [lockSheet, setLockSheet] = useState<{ need: 'L2' | 'L3'; reason: string } | null>(null)

  async function reload() {
    setLoading(true)
    try {
      const s = await getOwnerSubject(subjectId)
      if (s.assemblyPackage?.packageId) {
        Taro.redirectTo({
          url: `/pages/owner/assembly-disclosure/index?packageId=${s.assemblyPackage.packageId}`
        })
        return
      }
      if (s.subjectType === 'ELECTION') {
        Taro.redirectTo({ url: `/pages/owner/election/index?id=${subjectId}` })
        return
      }
      const p = await getSubjectProgress(subjectId)
      setSubject(s)
      setProgress(p)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  const meta = subject ? TYPE_META[subject.subjectType] : null
  const isMajor = subject?.subjectType === 'MAJOR'
  const isVoting = subject?.status === 'VOTING'
  const isSettled = subject?.status === 'SETTLED'
  const isClosed = subject?.status === 'CLOSED'
  const isPublished = subject?.status === 'PUBLISHED'
  const alreadyVoted = subject?.voted === true
  const authLevel = user?.auth_level ?? 0

  const countdown = useMemo(() => fmtCountdown(subject?.voteEndAt ?? null), [subject?.voteEndAt])

  if (loading || !subject || !meta) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
        <OwnerNavHeader title="议题详情" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: COLOR.grayLight }}>加载中…</Text>
        </View>
      </View>
    )
  }

  function checkConditions(): { ok: true } | { ok: false; need: 'L2' | 'L3'; reason: string } {
    if (!activeOpid) {
      return { ok: false, need: 'L2', reason: '请先选择名下房产作为表决身份' }
    }
    if (isMajor && authLevel < 3) {
      return {
        ok: false,
        need: 'L3',
        reason: '重大决议须完成 L3 刷脸认证后方可投票'
      }
    }
    if (!isMajor && authLevel < 2) {
      return { ok: false, need: 'L2', reason: '投票须完成 L2 实名认证（姓名 + 身份证）' }
    }
    return { ok: true }
  }

  async function onSubmitVote() {
    if (!choice) return
    const cond = checkConditions()
    if (!cond.ok) {
      // 设计稿要求：不满足条件用 LockSheet 弹层，而不是 toast
      saveVoteDraft({ subjectId, choice })
      setLockSheet({ need: cond.need, reason: cond.reason })
      return
    }
    saveVoteDraft({ subjectId, choice })
    Taro.navigateTo({
      url: `/pages/owner/vote-confirm/index?id=${subjectId}&choice=${choice}`
    })
  }

  function onLockGo() {
    if (!lockSheet) return
    const need = lockSheet.need
    setLockSheet(null)
    if (need === 'L3') {
      const returnTo = encodeURIComponent(
        choice
          ? `/pages/owner/vote-confirm/index?id=${subjectId}&choice=${choice}`
          : `/pages/owner/voting-detail/index?id=${subjectId}`
      )
      Taro.navigateTo({
        url: `/pages/auth/auth-l3-face/index?return=${returnTo}`
      })
    } else {
      Taro.navigateTo({ url: '/pages/auth/auth-l2/index' })
    }
  }

  /** ThresholdBar：横条 + 橙色 2/3 门槛线 + 「% ✓ 已过半」label */
  function renderThresholdBar(label: string, pct: number, color: string = COLOR.blue) {
    return (
      <View>
        <View className="flex items-center justify-between" style={{ marginBottom: '12rpx' }}>
          <Text style={{ fontSize: '26rpx', fontWeight: 400, color: COLOR.gray }}>{label}</Text>
          <Text
            style={{ fontSize: '26rpx', fontWeight: 600, color: COLOR.ink }}
          >
            {Math.round(pct)}%
          </Text>
        </View>
        <View
          style={{
            position: 'relative',
            height: '16rpx',
            backgroundColor: COLOR.line,
            borderRadius: '999rpx'
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: `${Math.min(pct, 100)}%`,
              height: '100%',
              backgroundColor: color,
              borderRadius: '999rpx'
            }}
          />
          {/* 2/3 门槛线 */}
          <View
            style={{
              position: 'absolute',
              left: `${THRESHOLD_PCT}%`,
              top: '-4rpx',
              bottom: '-4rpx',
              width: '4rpx',
              backgroundColor: COLOR.amber,
              borderRadius: '4rpx'
            }}
          />
        </View>
      </View>
    )
  }

  const showVotePanel = isVoting && !alreadyVoted

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
      <OwnerNavHeader title="议题详情" />

      <ScrollView
        scrollY
        className="flex-1"
        style={{ minHeight: 0 }}
      >
        <View style={{ padding: `24rpx 32rpx ${showVotePanel ? '400rpx' : '48rpx'}` }}>
          {/* 1. 标题区卡片 */}
          <View
            className="bg-white"
            style={{
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <View className="flex items-center" style={{ gap: '16rpx', marginBottom: '20rpx' }}>
              <Text
                style={{
                  display: 'inline-block',
                  padding: '6rpx 18rpx',
                  borderRadius: '12rpx',
                  backgroundColor: meta.soft,
                  fontSize: '24rpx',
                  color: meta.color,
                  fontWeight: 600,
                  lineHeight: 1.2
                }}
              >
                {meta.label}
              </Text>
              {isSettled && progress && (
                <View className="flex items-center" style={{ gap: '4rpx' }}>
                  <MiniIcon
                    name={progress.passed ? 'check' : 'close'}
                    size={24}
                    color={progress.passed ? COLOR.green : COLOR.red}
                    stroke={3}
                  />
                  <Text
                    style={{
                      fontSize: '24rpx',
                      fontWeight: 600,
                      color: progress.passed ? COLOR.green : COLOR.red
                    }}
                  >
                    {progress.passed ? '法定通过' : '未通过'}
                  </Text>
                </View>
              )}
              {isClosed && <Text style={{ fontSize: '24rpx', color: COLOR.amber }}>核算中</Text>}
              {isPublished && (
                <Text style={{ fontSize: '24rpx', color: COLOR.teal }}>公示中 · 未开投票</Text>
              )}
            </View>
            <Text
              style={{
                fontSize: '36rpx',
                fontWeight: 700,
                color: COLOR.ink,
                lineHeight: 1.45,
                display: 'block'
              }}
            >
              {subject.title}
            </Text>
            <View
              className="flex items-center"
              style={{
                gap: '32rpx',
                marginTop: '24rpx',
                fontSize: '24rpx',
                color: COLOR.grayLight
              }}
            >
              <Text>发起：业主委员会</Text>
              <Text>发布 {subject.voteStartAt?.slice(0, 10) ?? '-'}</Text>
            </View>
            {isVoting && (
              <View
                className="flex items-center justify-between"
                style={{
                  marginTop: '28rpx',
                  paddingTop: '24rpx',
                  borderTop: `1rpx solid ${COLOR.line}`,
                  overflow: 'hidden'
                }}
              >
                <Text style={{ fontSize: '26rpx', fontWeight: 400, color: COLOR.gray }}>
                  距投票截止
                </Text>
                <Text
                  style={{
                    flexShrink: 0,
                    fontSize: '28rpx',
                    fontWeight: 600,
                    color: countdown.urgent ? COLOR.red : COLOR.amber
                  }}
                >
                  {countdown.text}
                </Text>
              </View>
            )}
            {isPublished && (
              <View
                className="flex items-center justify-between"
                style={{
                  marginTop: '24rpx',
                  paddingTop: '24rpx',
                  borderTop: `1rpx solid ${COLOR.line}`
                }}
              >
                <Text style={{ fontSize: '26rpx', color: COLOR.gray }}>公示期至</Text>
                <Text style={{ fontSize: '26rpx', fontWeight: 600, color: COLOR.teal }}>
                  {subject.voteEndAt?.slice(0, 10) ?? '-'} {subject.voteEndAt?.slice(11, 16) ?? ''}
                </Text>
              </View>
            )}
          </View>

          {/* 2. 重大决议提示卡 */}
          {isMajor && (isVoting || isPublished) && (
          <View
            style={{
              marginTop: '24rpx',
              padding: '24rpx',
              borderRadius: '24rpx',
              backgroundColor: COLOR.redSoft
            }}
          >
            <View className="flex items-start" style={{ gap: '16rpx' }}>
              <MiniIcon name="alert" size={30} color={COLOR.red} stroke={3} />
              <Text
                style={{
                  flex: 1,
                  fontSize: '25rpx',
                  fontWeight: 400,
                  color: '#9A2B2B',
                  lineHeight: 1.6,
                  display: 'block'
                }}
              >
                本议题为<Text style={{ fontWeight: 700 }}>重大决议</Text>
                ，涉及大额维修资金动用。依《民法典》第二百七十八条，投票须完成{' '}
                <Text style={{ fontWeight: 700 }}>L3 刷脸认证</Text>
                ，且需专有面积与人数双过半、赞成方再过半方可通过。
              </Text>
            </View>
          </View>
          )}

          {/* 3. 双过半进度 */}
          {(isVoting || isSettled || isClosed) && progress && (
          <View
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text
              style={{
                fontSize: '28rpx',
                fontWeight: 600,
                color: COLOR.ink,
                marginBottom: '28rpx',
                display: 'block'
              }}
            >
              {isSettled ? '法定结算结果' : '实时双过半进度'}
            </Text>
            <View className="flex flex-col" style={{ gap: '28rpx' }}>
              {renderThresholdBar('参与表决专有面积', progress.participatingAreaRatio * 100)}
              {renderThresholdBar('参与表决业主人数', progress.participatingOwnerRatio * 100)}
              {isSettled && progress.supportAreaRatio != null &&
                renderThresholdBar(
                  '赞成方占参与比例',
                  progress.supportAreaRatio * 100,
                  COLOR.green
                )}
            </View>
            <View className="flex items-center" style={{ gap: '12rpx', marginTop: '24rpx' }}>
              <View style={{ width: '28rpx', height: '4rpx', backgroundColor: COLOR.amber }} />
              <Text style={{ fontSize: '22rpx', fontWeight: 400, color: COLOR.grayLight }}>
                橙线为法定 2/3（66.7%）门槛
              </Text>
            </View>
          </View>
          )}

        {/* 4. 结算结果横幅 */}
        {isSettled && progress && (
          <View
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              backgroundColor: progress.passed ? COLOR.greenSoft : COLOR.redSoft
            }}
          >
            <View className="flex items-center" style={{ gap: '16rpx' }}>
              <Text style={{ fontSize: '40rpx', color: progress.passed ? COLOR.green : COLOR.red }}>⚖</Text>
              <Text
                style={{
                  fontSize: '30rpx',
                  fontWeight: 700,
                  color: progress.passed ? COLOR.green : COLOR.red
                }}
              >
                {progress.passed ? '议案依法通过，进入执行阶段' : '议案未达法定门槛，不予通过'}
              </Text>
            </View>
            <Text
              style={{
                fontSize: '25rpx',
                color: COLOR.gray,
                marginTop: '16rpx',
                lineHeight: 1.6,
                display: 'block'
              }}
            >
              参与专有面积 {(progress.participatingAreaRatio * 100).toFixed(1)}%、人数{' '}
              {(progress.participatingOwnerRatio * 100).toFixed(1)}% 均已双过半
              {progress.supportAreaRatio != null
                ? `，赞成方占 ${(progress.supportAreaRatio * 100).toFixed(1)}%`
                : ''}
              ，依规则成立。
            </Text>
          </View>
        )}

        {/* 5. 议案正文 */}
        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
          }}
        >
          <Text
            style={{
              fontSize: '28rpx',
              fontWeight: 600,
              color: COLOR.ink,
              marginBottom: '20rpx',
              display: 'block'
            }}
          >
            议案正文
          </Text>
          <View style={{ fontSize: '28rpx', color: COLOR.gray, lineHeight: 1.75 }}>
            <MiniappRichText html={subject.content} />
          </View>
        </View>

        {/* 已投提示 */}
        {alreadyVoted && (
          <View
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              backgroundColor: COLOR.greenSoft
            }}
          >
            <View className="flex items-center" style={{ gap: '8rpx' }}>
              <MiniIcon name="check" size={28} color={COLOR.green} stroke={4} />
              <Text style={{ fontSize: '28rpx', color: COLOR.green, fontWeight: 600 }}>
                您已对本议题投票
              </Text>
            </View>
            <Text
              style={{
                fontSize: '24rpx',
                color: COLOR.gray,
                marginTop: '12rpx',
                lineHeight: 1.6,
                display: 'block'
              }}
            >
              投票记录已加密上链，议题结算后将公示双过半结果。
            </Text>
          </View>
        )}

        {/* 已截止提示 */}
        {isClosed && !alreadyVoted && (
          <Text
            className="text-center"
            style={{
              display: 'block',
              fontSize: '25rpx',
              color: COLOR.grayLight,
              marginTop: '32rpx',
              lineHeight: 1.6
            }}
          >
            投票已截止，不再接受新票。系统正在进行法定核算，结果将于 3 个工作日内公示。
          </Text>
        )}
        </View>
      </ScrollView>

      {/* 7. 底部投票面板（固定） */}
      {showVotePanel && (
        <View
          className="bg-white"
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            borderTop: `1rpx solid ${COLOR.line}`,
            boxShadow: '0 -16rpx 48rpx -32rpx rgba(0,0,0,0.2)'
          }}
        >
          <View style={{ padding: '32rpx 32rpx 56rpx' }}>
          {/* 表决房产 chip */}
          <View
            className="flex items-center"
            onClick={() => Taro.navigateTo({ url: '/pages/owner/property-list/index' })}
            style={{
              gap: '12rpx',
              marginBottom: '24rpx',
              padding: '16rpx 24rpx',
              borderRadius: '16rpx',
              backgroundColor: COLOR.blueSoft
            }}
          >
            <MiniIcon name="home" size={28} color={COLOR.blue} />
            <Text style={{ flex: 1, fontSize: '25rpx', fontWeight: 400, color: COLOR.blue }}>
              {activeOpid ? '以当前选择的名下房产参与表决' : '请选择名下房产作为表决身份'}
            </Text>
            <Text style={{ fontSize: '30rpx', color: COLOR.blue }}>›</Text>
          </View>

          {/* 三选项 */}
          <View className="flex" style={{ gap: '20rpx' }}>
            {CHOICE_OPTIONS.map((o) => {
              const on = choice === o.key
              return (
                <View
                  key={o.key}
                  className="flex-1 flex flex-col items-center"
                  onClick={() => setChoice(o.key)}
                  style={{
                    gap: '8rpx',
                    height: '116rpx',
                    borderRadius: '20rpx',
                    justifyContent: 'center',
                    backgroundColor: on ? o.color : `${o.color}14`,
                    border: on
                      ? `3rpx solid ${o.color}`
                      : '3rpx solid transparent'
                  }}
                >
                  <MiniIcon name={o.icon} size={42} color={on ? '#FFFFFF' : o.color} stroke={3} />
                  <Text
                    style={{
                      fontSize: '26rpx',
                      fontWeight: 600,
                      color: on ? '#FFFFFF' : o.color
                    }}
                  >
                    {o.label}
                  </Text>
                </View>
              )
            })}
          </View>

          {/* 主按钮 */}
          <Button
            disabled={!choice}
            onClick={onSubmitVote}
            style={{
              marginTop: '24rpx',
              height: '96rpx',
              borderRadius: '14rpx',
              backgroundColor: !choice
                ? (isMajor ? '#F0B2B2' : '#C5CFDD')
                : isMajor ? COLOR.red : COLOR.blue,
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 600,
              lineHeight: '96rpx'
            }}
          >
            {isMajor ? '刷脸确认投票' : '确认投票'}
          </Button>
          </View>
        </View>
      )}

      {/* 8. LockSheet（条件不满足时弹层，取代 toast） */}
      {lockSheet && (
        <View
          className="fixed inset-0 flex items-end"
          style={{ backgroundColor: 'rgba(15,25,45,0.45)', zIndex: 60 }}
          onClick={() => setLockSheet(null)}
        >
          <View
            className="w-full bg-white"
            style={{
              borderTopLeftRadius: '40rpx',
              borderTopRightRadius: '40rpx',
              padding: '48rpx 48rpx 68rpx'
            }}
            catchMove
          >
            <View
              className="flex items-center justify-center"
              style={{
                width: '112rpx',
                height: '112rpx',
                borderRadius: '999rpx',
                margin: '0 auto 24rpx',
                backgroundColor: lockSheet.need === 'L3' ? COLOR.redSoft : COLOR.blueSoft
              }}
            >
              <MiniIcon
                name="shield"
                size={58}
                color={lockSheet.need === 'L3' ? COLOR.red : COLOR.blue}
                stroke={4}
              />
            </View>
            <Text
              className="text-center"
              style={{
                display: 'block',
                fontSize: '36rpx',
                fontWeight: 600,
                color: COLOR.ink
              }}
            >
              {lockSheet.need === 'L3' ? '请完成 L3 认证' : '请先完成实名认证'}
            </Text>
            <Text
              className="text-center"
              style={{
                display: 'block',
                fontSize: '28rpx',
                color: COLOR.gray,
                marginTop: '16rpx',
                lineHeight: 1.6
              }}
            >
              {lockSheet.reason}
            </Text>
            <Button
              onClick={onLockGo}
              style={{
                marginTop: '40rpx',
                height: '96rpx',
                borderRadius: '16rpx',
                backgroundColor: lockSheet.need === 'L3' ? COLOR.red : COLOR.blue,
                color: '#FFFFFF',
                fontSize: '30rpx',
                fontWeight: 600,
                lineHeight: '96rpx'
              }}
            >
              {lockSheet.need === 'L3' ? '立即刷脸认证（L3）' : '去实名认证（L2）'}
            </Button>
            <View
              className="text-center"
              onClick={() => setLockSheet(null)}
              style={{ marginTop: '24rpx', padding: '16rpx 0' }}
            >
              <Text style={{ fontSize: '30rpx', color: COLOR.gray }}>暂不</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
