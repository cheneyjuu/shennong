/**
 * 关联业务：业主端只读查看已正式发布的业主大会材料与纸质投票办理状态。
 *
 * 当前业主大会只支持“书面征求意见 + 纸质投票”。本模块不承载线上表决、
 * 电子签名或其他住户的表决选择；所有披露内容和本人参与状态均由后端按
 * 当前业主、社区与正式发布状态校验后返回。
 */
import { apiGet } from './api'

export type OwnersAssemblyDisclosureStage = 'PUBLIC_NOTICE' | 'PAPER_VOTING' | 'RESULT_FORMED'

export interface OwnersAssemblyDisclosureMaterial {
  materialId: number
  fileName: string
  contentType: string | null
  fileSize: number | null
}

export interface OwnersAssemblyPublicNotice extends OwnersAssemblyDisclosureMaterial {
  contentSha256: string | null
  publishedAt: string | null
}

export interface OwnersAssemblyDisclosureSubject {
  subjectId: number
  subjectType: 'GENERAL' | 'MAJOR' | 'ELECTION'
  title: string
  content: string | null
  status: string
}

export interface OwnersAssemblyDisclosureRule {
  meetingForm: 'WRITTEN_CONSULTATION'
  votingChannel: 'PAPER_ONLY'
  planPublicityDays: number
  nonResponsePolicy: string
  paperBallotSealRequired: boolean
}

export interface OwnersAssemblyDisclosureParticipation {
  eligible: boolean
  participated: boolean
  participatedAt: string | null
}

/**
 * 后端仅对正式发布后的表决包返回本 DTO。未发布、跨社区或无权查看时，
 * 后端按“资源不存在”处理，客户端不得以旧议题数据或静态内容兜底展示。
 */
export interface OwnersAssemblyDisclosure {
  packageId: number
  assemblyTitle: string
  stage: OwnersAssemblyDisclosureStage
  publicNotice: OwnersAssemblyPublicNotice
  planAttachments: OwnersAssemblyDisclosureMaterial[]
  subjects: OwnersAssemblyDisclosureSubject[]
  rule: OwnersAssemblyDisclosureRule
  publicNoticeStartAt: string | null
  publicNoticeEndAt: string | null
  voteStartAt: string | null
  voteEndAt: string | null
  paperVotingInstruction: string
  participation: OwnersAssemblyDisclosureParticipation
}

export interface OwnersAssemblyMaterialDownloadTicket {
  materialId: number
  originalFileName: string
  contentType: string | null
  fileSize: number | null
  downloadUrl: string
  expiresAt: string
}

export function getOwnerAssemblyDisclosure(packageId: number): Promise<OwnersAssemblyDisclosure> {
  return apiGet<OwnersAssemblyDisclosure>(`/me/owners-assembly-disclosures/${packageId}`)
}

/**
 * 附件不直接暴露对象存储地址；每次打开前由后端重新核验业主可见性并签发短期地址。
 */
export function getOwnerAssemblyMaterialDownloadTicket(
  packageId: number,
  materialId: number
): Promise<OwnersAssemblyMaterialDownloadTicket> {
  return apiGet<OwnersAssemblyMaterialDownloadTicket>(
    `/me/owners-assembly-disclosures/${packageId}/materials/${materialId}/download-ticket`
  )
}
