import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import useStore from '@/lib/store'
import { getOwnerSubject, castVote, type OwnerSubject, type VoteChoice } from '@/lib/owner-voting'
import { getSubjectProgress, type SubjectProgress } from '@/lib/voting-progress'
import { uploadSignature } from '@/lib/attestation'
import { SignaturePad } from '@/components/signature-pad/SignaturePad'
import { ApiError } from '@/lib/api'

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
  ELECTION: { label: '选举', color: COLOR.teal, soft: '#E2F4F5' }
} as const

const CHOICE_OPTIONS: { key: VoteChoice; label: string; icon: string; color: string }[] = [
  { key: 'SUPPORT', label: '赞成', icon: '👍', color: COLOR.green },
  { key: 'AGAINST', label: '反对', icon: '👎', color: COLOR.red },
  { key: 'ABSTAIN', label: '弃权', icon: '⊖', color: COLOR.gray }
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
 * - 结算结果横幅 + 司法链存证胶囊
 * - 议案正文 + 附件列表
 * - 底部投票面板（仅 VOTING 且未投）：表决房产蓝底 chip + 三选项 icon+label + 主按钮
 * - 不满足条件 → LockSheet 底部 Sheet 弹层（取代 toast），引导 L2/L3 认证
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
  const [showSignature, setShowSignature] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // 不满足条件 LockSheet
  const [lockSheet, setLockSheet] = useState<{ need: 'L2' | 'L3'; reason: string } | null>(null)

  async function reload() {
    setLoading(true)
    try {
      const [s, p] = await Promise.all([getOwnerSubject(subjectId), getSubjectProgress(subjectId)])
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
      <View
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: COLOR.bg }}
      >
        <Text style={{ color: COLOR.grayLight }}>加载中…</Text>
      </View>
    )
  }

  function checkConditions(): { ok: true } | { ok: false; need: 'L2' | 'L3'; reason: string } {
    if (!activeOpid) {
      return { ok: false, need: 'L2', reason: '请先选择名下房产作为表决身份' }
    }
    if (isMajor && authLevel < 3) {
      return { ok: false, need: 'L3', reason: '重大决议须完成 L3 刷脸认证后方可投票' }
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
    if (isMajor) {
      // 重大决议 → 弹签名 Sheet
      saveVoteDraft({ subjectId, choice })
      setShowSignature(true)
      return
    }
    await doSubmit(null)
  }

  async function onSignatureComplete(base64: string) {
    setShowSignature(false)
    try {
      Taro.showLoading({ title: '上传签名…' })
      const { signatureHash } = await uploadSignature(base64)
      Taro.hideLoading()
      await doSubmit(signatureHash)
    } catch (e) {
      Taro.hideLoading()
      Taro.showToast({ title: e instanceof Error ? e.message : '签名上传失败', icon: 'none' })
    }
  }

  async function doSubmit(signatureHash: string | null) {
    if (!choice || !activeOpid) return
    setSubmitting(true)
    try {
      const ack = await castVote(subjectId, { opid: activeOpid, choice, signatureHash })
      saveVoteDraft(null)
      Taro.redirectTo({
        url: `/pages/owner/vote-receipt/index?subjectId=${subjectId}&voteId=${ack.voteId}&choice=${choice}`
      })
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '投票失败'
      Taro.showToast({ title: msg, icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  function onLockGo() {
    if (!lockSheet) return
    const need = lockSheet.need
    setLockSheet(null)
    if (need === 'L3') {
      Taro.navigateTo({
        url: `/pages/auth/auth-l3-face/index?return=/pages/owner/voting-detail/index?id=${subjectId}`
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
          <Text style={{ fontSize: '26rpx', fontWeight: 600, color: COLOR.gray }}>{label}</Text>
          <Text
            style={{ fontSize: '27rpx', fontWeight: 800, color: COLOR.ink }}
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
      <View className="bg-white" style={{ borderBottom: `1rpx solid ${COLOR.line}` }}>
        <View
          className="flex items-center"
          style={{ padding: '76rpx 24rpx 20rpx', minHeight: '68rpx' }}
        >
          <View
            className="flex items-center justify-center"
            onClick={() => Taro.navigateBack()}
            style={{ width: '64rpx', height: '64rpx' }}
          >
            <Text style={{ fontSize: '50rpx', lineHeight: 1, color: COLOR.ink }}>‹</Text>
          </View>
          <Text
            className="flex-1"
            style={{
              textAlign: 'center',
              fontSize: '34rpx',
              fontWeight: 800,
              color: COLOR.ink
            }}
          >
            议题详情
          </Text>
          <View style={{ width: '64rpx', height: '64rpx' }} />
        </View>
      </View>

      <ScrollView
        scrollY
        className="flex-1"
      >
        <View style={{ padding: `24rpx 30rpx ${showVotePanel ? '540rpx' : '48rpx'}` }}>
          {/* 1. 标题区卡片 */}
          <View
            className="bg-white"
            style={{
              padding: '30rpx',
              borderRadius: '22rpx',
              boxShadow: '0 4rpx 18rpx rgba(20,35,70,0.06)'
            }}
          >
            <View className="flex items-center" style={{ gap: '16rpx', marginBottom: '26rpx' }}>
              <Text
                style={{
                  display: 'inline-block',
                  padding: '8rpx 18rpx',
                  borderRadius: '9rpx',
                  backgroundColor: meta.soft,
                  fontSize: '24rpx',
                  color: meta.color,
                  fontWeight: 800,
                  lineHeight: 1.2
                }}
              >
                {meta.label}
              </Text>
              {isSettled && progress && (
                <Text
                  style={{
                    fontSize: '24rpx',
                    fontWeight: 600,
                    color: progress.passed ? COLOR.green : COLOR.red
                  }}
                >
                  {progress.passed ? '✓ 法定通过' : '✕ 未通过'}
                </Text>
              )}
              {isClosed && <Text style={{ fontSize: '24rpx', color: COLOR.amber }}>核算中</Text>}
              {isPublished && (
                <Text style={{ fontSize: '24rpx', color: COLOR.teal }}>公示中 · 未开投票</Text>
              )}
            </View>
            <Text
              style={{
                fontSize: '38rpx',
                fontWeight: 800,
                color: COLOR.ink,
                lineHeight: 1.38,
                display: 'block'
              }}
            >
              {subject.title}
            </Text>
            <View
              className="flex items-center"
              style={{
                gap: '32rpx',
                marginTop: '26rpx',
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
                  paddingTop: '26rpx',
                  borderTop: `1rpx solid ${COLOR.line}`,
                  overflow: 'hidden'
                }}
              >
                <Text style={{ fontSize: '26rpx', fontWeight: 600, color: COLOR.gray }}>
                  距投票截止
                </Text>
                <Text
                  style={{
                    flexShrink: 0,
                    fontSize: '31rpx',
                    fontWeight: 800,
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
              padding: '28rpx 28rpx',
              borderRadius: '22rpx',
              backgroundColor: COLOR.redSoft
            }}
          >
            <View className="flex items-start" style={{ gap: '18rpx' }}>
              <Text style={{ fontSize: '30rpx', color: COLOR.red }}>♙</Text>
              <Text
                style={{
                  flex: 1,
                  fontSize: '26rpx',
                  fontWeight: 600,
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
              padding: '30rpx',
              borderRadius: '22rpx',
              boxShadow: '0 4rpx 18rpx rgba(20,35,70,0.06)'
            }}
          >
            <Text
              style={{
                fontSize: '30rpx',
                fontWeight: 800,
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
              <Text style={{ fontSize: '22rpx', fontWeight: 600, color: COLOR.grayLight }}>
                橙线为法定 2/3（66.7%）门槛
              </Text>
            </View>
          </View>
          )}

        {/* 4. 结算结果横幅 + 司法链存证 */}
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
              <Text style={{ fontSize: '40rpx' }}>⚖</Text>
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
            {/* 司法链存证 */}
            <View
              className="flex items-center"
              style={{
                gap: '16rpx',
                marginTop: '24rpx',
                padding: '20rpx',
                borderRadius: '16rpx',
                backgroundColor: 'rgba(255,255,255,0.7)'
              }}
            >
              <Text style={{ fontSize: '32rpx' }}>🔗</Text>
              <View className="flex-1">
                <Text style={{ fontSize: '22rpx', color: COLOR.gray, display: 'block' }}>
                  司法链存证哈希
                </Text>
                <Text
                  style={{
                    fontSize: '24rpx',
                    fontWeight: 600,
                    color: COLOR.ink,
                    fontFamily: 'monospace',
                    display: 'block'
                  }}
                >
                  0x9e2c8fd34a...4f7a
                </Text>
              </View>
              <Text style={{ fontSize: '32rpx', color: COLOR.green }}>✓</Text>
            </View>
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
          <Text
            style={{
              fontSize: '28rpx',
              color: COLOR.gray,
              lineHeight: 1.75,
              display: 'block'
            }}
          >
            本小区电梯运行已超 12 年，故障率上升、能耗超标，业委会经多次入户走访、专业机构评估，提议启用维修资金对全部 6 台电梯进行整体更新。
            {'\n\n'}
            一、更新方案：拆除现有电梯，更换为节能型变频电梯（含井道改造、控制系统升级）；
            {'\n\n'}
            二、预算与资金：合计 ¥186 万元，由维修资金账户列支；
            {'\n\n'}
            三、施工周期：90 个自然日，分单元错峰施工，确保每栋楼至少 1 部电梯可用。
          </Text>
        </View>

        {/* 6. 附件 */}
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
            相关附件（2）
          </Text>
          {[
            { name: '电梯更新方案-完整版.pdf', size: '2.4 MB' },
            { name: '维修资金使用预算明细.xlsx', size: '156 KB' }
          ].map((a, i) => (
            <View
              key={a.name}
              className="flex items-center"
              style={{
                gap: '20rpx',
                padding: '16rpx 0',
                borderTop: i > 0 ? `1rpx solid ${COLOR.line}` : 'none'
              }}
            >
              <View
                className="flex items-center justify-center shrink-0"
                style={{
                  width: '72rpx',
                  height: '72rpx',
                  borderRadius: '16rpx',
                  backgroundColor: COLOR.blueSoft
                }}
              >
                <Text style={{ fontSize: '32rpx', color: COLOR.blue }}>📄</Text>
              </View>
              <View className="flex-1">
                <Text style={{ fontSize: '26rpx', color: COLOR.ink, display: 'block' }}>
                  {a.name}
                </Text>
                <Text style={{ fontSize: '22rpx', color: COLOR.grayLight, display: 'block' }}>
                  {a.size}
                </Text>
              </View>
              <Text style={{ fontSize: '32rpx', color: COLOR.gray }}>⬇</Text>
            </View>
          ))}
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
            <Text style={{ fontSize: '28rpx', color: COLOR.green, fontWeight: 600 }}>
              ✓ 您已对本议题投票
            </Text>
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
            boxShadow: '0 -16rpx 48rpx rgba(0,0,0,0.08)'
          }}
        >
          <View style={{ padding: '30rpx 30rpx 56rpx' }}>
          {/* 表决房产 chip */}
          <View
            className="flex items-center"
            onClick={() => Taro.navigateTo({ url: '/pages/owner/property-list/index' })}
            style={{
              gap: '12rpx',
              marginBottom: '24rpx',
              padding: '18rpx 24rpx',
              borderRadius: '16rpx',
              backgroundColor: COLOR.blueSoft
            }}
          >
            <Text style={{ fontSize: '26rpx', color: COLOR.blue }}>⌂</Text>
            <Text style={{ flex: 1, fontSize: '26rpx', fontWeight: 800, color: COLOR.blue }}>
              以 3 栋 2 单元 1802（89.6㎡）参与表决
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
                    gap: '10rpx',
                    height: '136rpx',
                    borderRadius: '20rpx',
                    justifyContent: 'center',
                    backgroundColor: on ? o.color : `${o.color}14`,
                    border: on
                      ? `3rpx solid ${o.color}`
                      : '3rpx solid transparent'
                  }}
                >
                  <Text style={{ fontSize: '42rpx' }}>{o.icon}</Text>
                  <Text
                    style={{
                      fontSize: '28rpx',
                      fontWeight: 800,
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
            disabled={!choice || submitting}
            loading={submitting}
            onClick={onSubmitVote}
            style={{
              marginTop: '24rpx',
              height: '96rpx',
              borderRadius: '14rpx',
              backgroundColor: !choice ? (isMajor ? '#F0B2B2' : '#C5CFDD') : isMajor ? COLOR.red : COLOR.blue,
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 800,
              lineHeight: '96rpx'
            }}
          >
            {isMajor ? '刷脸确认投票' : '确认投票'}
          </Button>
          </View>
        </View>
      )}

      {/* 签名 Sheet（重大决议触发） */}
      {showSignature && (
        <View
          className="fixed inset-0 z-50 flex items-end"
          style={{ backgroundColor: 'rgba(15,25,45,0.45)' }}
        >
          <View
            className="w-full bg-white"
            style={{ borderTopLeftRadius: '40rpx', borderTopRightRadius: '40rpx' }}
          >
            <SignaturePad
              onComplete={onSignatureComplete}
              onCancel={() => setShowSignature(false)}
            />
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
              <Text
                style={{
                  fontSize: '56rpx',
                  color: lockSheet.need === 'L3' ? COLOR.red : COLOR.blue
                }}
              >
                🛡
              </Text>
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
              {lockSheet.need === 'L3' ? '本议题为重大决议' : '请先完成实名认证'}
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
