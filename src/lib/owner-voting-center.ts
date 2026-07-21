// 关联业务：将普通议题与维修方案表决统一投影到 C 端“投票”任务中心。
import type { SubjectStatus } from './owner-voting'
import type { RepairProjectVotingTask } from './repair'

export type OwnerVotingStage = Extract<SubjectStatus, 'PUBLISHED' | 'VOTING' | 'CLOSED' | 'SETTLED'>

export interface RepairVotingTaskGroup {
  task: RepairProjectVotingTask
  propertyCount: number
}

/** 同一维修项目可覆盖业主名下多套房屋，任务中心只展示一张项目卡片。 */
export function groupRepairVotingTasks(tasks: RepairProjectVotingTask[]): RepairVotingTaskGroup[] {
  const grouped = new Map<number, RepairVotingTaskGroup>()
  tasks.forEach((task) => {
    const current = grouped.get(task.projectId)
    if (current) {
      current.propertyCount += 1
      return
    }
    grouped.set(task.projectId, { task, propertyCount: 1 })
  })
  return [...grouped.values()]
}

/** 维修表决与通用议题共用页面阶段，但不改写后端表决包状态。 */
export function repairVotingStage(task: RepairProjectVotingTask, now = Date.now()): OwnerVotingStage {
  if (task.status === 'SETTLED') return 'SETTLED'
  if (task.status === 'VOIDED') return 'CLOSED'
  if (task.status === 'PREPARED') return 'PUBLISHED'
  const voteEndAt = Date.parse(task.voteEndAt)
  if (task.status === 'VOTING' && Number.isFinite(voteEndAt) && voteEndAt <= now) return 'CLOSED'
  return 'VOTING'
}

export function repairVotingPropertyLabel(group: RepairVotingTaskGroup): string {
  if (group.propertyCount > 1) return `本人 ${group.propertyCount} 套房屋`
  return [group.task.buildingName, group.task.unitName, group.task.roomName].filter(Boolean).join(' · ')
}
