/**
 * 业主侧议题进度查询——对齐后端 OwnerVotingController.progressForOwner。
 *
 * 注意：管理端路径 `/voting-subjects/{id}/progress` 要求 `voting:subject:audit` 权限，
 * 业主无权访问，会 403。业主端必须走 `/me/voting-subjects/{id}/progress`。
 */
import { apiGet } from './api'
import type { SubjectStatus, VotingScope } from './owner-voting'

export interface SubjectProgress {
  subjectId: number
  status: SubjectStatus
  scope: VotingScope
  scopeReferenceId: number | null
  totalArea: number
  totalOwnerCount: number
  participatingArea: number
  participatingOwnerCount: number
  participatingAreaRatio: number
  participatingOwnerRatio: number
  supportArea: number | null
  supportOwnerCount: number | null
  supportAreaRatio: number | null
  supportOwnerRatio: number | null
  thresholdNumerator: number
  thresholdDenominator: number
  quorumSatisfied: boolean
  settled: boolean
  passed: boolean
  /** 立项时冻结的分母快照；存量或非选举议题可能为空。 */
  denominatorSnapshotId: number | null
  denominatorMerkleRoot: string | null
}

export function getSubjectProgress(subjectId: number): Promise<SubjectProgress> {
  return apiGet<SubjectProgress>(`/me/voting-subjects/${subjectId}/progress`)
}
