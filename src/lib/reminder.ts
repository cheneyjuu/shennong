/**
 * 催票任务（工作端）。
 *
 * USE_MOCK=true 时返回前端 stub 数据：
 *   - 列出我责任田内进行中议题 + 每个议题在我责任田内的「未投/已投」户数；
 *   - 标记某户业主「已通知」（电话/上门/微信 渠道），写入前端内存 state（不持久化）。
 *
 * USE_MOCK=false 时走 pangu 后端真实接口：
 *   - GET /reminder/tasks
 *   - GET /reminder/tasks/{subjectId}/pending
 *   - POST /reminder/tasks/{subjectId}/notify
 */
import env from '@/config/env'
import { apiGet, apiPost } from './api'

const useReminderMock = env.USE_REMINDER_MOCK ?? env.USE_MOCK

export type ReminderChannel = 'PHONE' | 'VISIT' | 'WECHAT'

export interface ReminderTask {
  subjectId: number
  subjectTitle: string
  subjectType: 'GENERAL' | 'MAJOR' | 'ELECTION'
  voteEndAt: string
  /** 我责任田内的应投总数与未投数 */
  totalCount: number
  pendingCount: number
}

export interface ReminderPendingOwner {
  uid: number
  nickName: string
  phoneMasked: string
  buildingId: number
  roomId: number
  /** 已被催的渠道（多渠道时为复合） */
  notified: ReminderChannel[] | null
  notifiedAt: string | null
  note?: string | null
}

export interface SendMobilizationReminderInput {
  buildingId: number
  message?: string | null
}

export interface VotingMobilizationReminder {
  reminderId: number
  subjectId: number
  tenantId: number
  buildingId: number
  sentByUserId: number
  permissionId: number | null
  targetScope: 'UNVOTED_BUILDING_OWNERS'
  targetCount: number
  messageTemplate: 'VOTE_REMINDER'
  message: string | null
  outboxEventId: number
  sentAt: string
}

export type VoteChoice = 'SUPPORT' | 'AGAINST' | 'ABSTAIN'

export interface OfflineProxyVoteInput {
  opid: number
  targetId?: number | null
  choice: VoteChoice
  offlineEvidenceHash?: string | null
}

export interface VoteAcknowledgement {
  voteId: number
  voted: boolean
}

export async function listReminderTasks(): Promise<ReminderTask[]> {
  if (useReminderMock) {
    return [
      {
        subjectId: 9001,
        subjectTitle: '电梯更新改造专项维修资金使用',
        subjectType: 'MAJOR',
        voteEndAt: '2026-07-01T18:00:00Z',
        totalCount: 84,
        pendingCount: 12
      },
      {
        subjectId: 9002,
        subjectTitle: '业委会委员换届选举',
        subjectType: 'ELECTION',
        voteEndAt: '2026-07-08T18:00:00Z',
        totalCount: 84,
        pendingCount: 49
      }
    ]
  }
  return apiGet<ReminderTask[]>('/reminder/tasks')
}

export async function listPendingOwners(subjectId: number): Promise<ReminderPendingOwner[]> {
  if (useReminderMock) {
    return Array.from({ length: 8 }, (_, i) => ({
      uid: 70010 + i,
      nickName: `业${10 + i}**`,
      phoneMasked: `138****${(20 + i).toString().padStart(4, '0')}`,
      buildingId: 30001 + (i % 3),
      roomId: 100 * (i + 1) + 1,
      notified: i === 0 ? ['PHONE'] : null,
      notifiedAt: i === 0 ? '2026-06-23T15:30:00Z' : null,
      note: null
    }))
  }
  return apiGet<ReminderPendingOwner[]>(`/reminder/tasks/${subjectId}/pending`)
}

export async function markNotified(
  subjectId: number,
  uid: number,
  channel: ReminderChannel,
  note?: string
): Promise<void> {
  if (useReminderMock) {
    await new Promise((r) => setTimeout(r, 300))
    return
  }
  await apiPost<void>(`/reminder/tasks/${subjectId}/notify`, { uid, channel, note })
}

export async function sendMobilizationReminder(
  subjectId: number,
  input: SendMobilizationReminderInput
): Promise<VotingMobilizationReminder> {
  return apiPost<VotingMobilizationReminder>(
    `/voting-subjects/${subjectId}/mobilization-reminders`,
    {
      buildingId: input.buildingId,
      message: input.message?.trim() || null
    }
  )
}

export async function castOfflineProxyVote(
  subjectId: number,
  input: OfflineProxyVoteInput
): Promise<VoteAcknowledgement> {
  return apiPost<VoteAcknowledgement>(
    `/voting-subjects/${subjectId}/offline-proxy-votes`,
    {
      opid: input.opid,
      targetId: input.targetId ?? null,
      choice: input.choice,
      offlineEvidenceHash: input.offlineEvidenceHash?.trim() || null
    }
  )
}
