// 关联业务：在业主报修详情中按章节展示已锁定维修工程方案，不披露逐户分摊和人员隐私。
import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import MiniIcon from '@/components/common/MiniIcon'
import {
  getMyRepairProjectAttachmentTicket,
  getMyRepairProjectDecisionAttachmentTicket,
  type OwnerRepairProjectDisclosure,
  type OwnerRepairPublishedPlan
} from '@/lib/repair-project-disclosure'

interface Props {
  disclosure: OwnerRepairProjectDisclosure
  decisionId?: number
}

type PublishedAttachment = OwnerRepairPublishedPlan['attachments'][number]

const PROJECT_STATUS_LABEL: Record<OwnerRepairProjectDisclosure['status'], string> = {
  DRAFT: '方案编制中',
  PLAN_LOCKED: '方案已锁定',
  GOVERNANCE_IN_PROGRESS: '治理程序进行中',
  AUTHORIZED: '已获授权',
  CONTRACT_EFFECTIVE: '合同已生效',
  IN_PROGRESS: '施工中',
  PENDING_ACCEPTANCE: '待验收',
  COMPLETED: '已完成',
  WARRANTY: '质保期内',
  ARCHIVED: '已归档',
  CANCELLED: '已取消'
}

const SUPPLIER_SELECTION_LABEL: Record<OwnerRepairPublishedPlan['supplierSelectionMethod'], string> = {
  COMPETITIVE_QUOTATION: '竞争性询价',
  FRAMEWORK_SUPPLIER: '框架供应商',
  DIRECT_AWARD: '依法直接委托',
  EMERGENCY_APPOINTMENT: '紧急指定'
}

const EVIDENCE_STAGE_LABEL: Record<OwnerRepairPublishedPlan['evidenceRequirements'][number]['stage'], string> = {
  BEFORE_CONSTRUCTION: '施工前',
  MATERIAL_ENTRY: '材料进场',
  DURING_CONSTRUCTION: '施工过程',
  CONCEALED_WORK: '隐蔽工程',
  COMPLETION: '完工',
  ACCEPTANCE: '验收'
}

const PAYMENT_LABEL: Record<OwnerRepairPublishedPlan['paymentMilestones'][number]['type'], string> = {
  ADVANCE: '首次支取',
  PROGRESS: '进度款',
  COMPLETION: '完工款',
  WARRANTY_RELEASE: '质保金释放'
}

const EVIDENCE_CODE_LABEL: Record<string, string> = {
  SIGNED_CONTRACT: '已签合同',
  PROGRESS_RECORD: '施工进度记录',
  ACCEPTANCE: '验收材料',
  SETTLEMENT: '结算材料',
  WARRANTY_EXPIRED_CERTIFICATE: '质保期届满证明'
}

const ATTACHMENT_PURPOSE_LABEL: Record<PublishedAttachment['purpose'], string> = {
  ORIGINAL_QUOTE: '原始报价',
  SITE_PHOTO: '现场照片',
  OFFICIAL_DOCUMENT: '正式文件',
  OTHER: '其他资料'
}

function money(value: number): string {
  return Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function ratio(value: number): string {
  return `${(Number(value) * 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}%`
}

function fileSize(value: number): string {
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`
  if (value >= 1024) return `${Math.ceil(value / 1024)} KB`
  return `${value} B`
}

function dateTime(value: string): string {
  const normalized = value.replace('T', ' ')
  return normalized.length >= 16 ? normalized.slice(0, 16) : normalized
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 700, color: '#1A2230' }}>
      {children}
    </Text>
  )
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: '50%', padding: '14rpx 12rpx 14rpx 0' }}>
      <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2' }}>{label}</Text>
      <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '25rpx', lineHeight: 1.55, color: '#303947' }}>
        {value}
      </Text>
    </View>
  )
}

function RichTextBlock({ title, html }: { title: string; html: string }) {
  return (
    <View style={{ marginTop: '22rpx' }}>
      <Text style={{ display: 'block', marginBottom: '10rpx', fontSize: '23rpx', fontWeight: 600, color: '#5A6677' }}>
        {title}
      </Text>
      <View style={{ fontSize: '25rpx', lineHeight: 1.75, color: '#303947' }}>
        <MiniappRichText html={html} />
      </View>
    </View>
  )
}

function projectScope(disclosure: OwnerRepairProjectDisclosure): string {
  if (disclosure.scopeType === 'COMMUNITY') return '全小区公共区域'
  if (disclosure.scopeType === 'BUILDING_UNIT') return disclosure.unitName ? `${disclosure.unitName}单元` : '楼栋单元'
  return '整栋公共区域'
}

function acceptanceRule(plan: OwnerRepairPublishedPlan): string | null {
  if (!plan.affectedOwnerPassRule || !plan.minimumAffectedOwnerAcceptors) return null
  if (plan.affectedOwnerPassRule === 'ALL') {
    return `至少 ${plan.minimumAffectedOwnerAcceptors} 位受影响业主参与，参与人全部同意`
  }
  return `至少 ${plan.minimumAffectedOwnerAcceptors} 位受影响业主参与，同意比例不低于 ${ratio(plan.affectedOwnerApprovalRatio ?? 0)}`
}

export default function OwnerRepairProjectDisclosurePanel({ disclosure, decisionId }: Props) {
  const { plan } = disclosure
  const [openingAttachmentId, setOpeningAttachmentId] = useState<number | null>(null)
  const ownerAcceptanceRule = acceptanceRule(plan)
  const projectItemOrdinalById = new Map(
    plan.items.map((item, index) => [item.itemId, index + 1])
  )

  async function openAttachment(attachment: PublishedAttachment) {
    setOpeningAttachmentId(attachment.attachmentId)
    Taro.showLoading({ title: '正在打开资料' })
    try {
      if (!decisionId && !disclosure.workOrderId) throw new Error('当前方案缺少附件访问凭据')
      const ticket = decisionId
        ? await getMyRepairProjectDecisionAttachmentTicket(decisionId, attachment.attachmentId)
        : await getMyRepairProjectAttachmentTicket(Number(disclosure.workOrderId), attachment.attachmentId)
      if (attachment.contentType.startsWith('image/')) {
        await Taro.previewImage({ current: ticket.downloadUrl, urls: [ticket.downloadUrl] })
        return
      }
      const downloaded = await Taro.downloadFile({ url: ticket.downloadUrl })
      if (downloaded.statusCode < 200 || downloaded.statusCode >= 300) {
        throw new Error('资料下载失败')
      }
      await Taro.openDocument({ filePath: downloaded.tempFilePath, showMenu: true })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '资料暂时无法打开', icon: 'none' })
    } finally {
      Taro.hideLoading()
      setOpeningAttachmentId(null)
    }
  }

  return (
    <View className="bg-white" style={{ padding: '30rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
      <View className="flex items-start" style={{ gap: '18rpx' }}>
        <View
          className="flex items-center justify-center"
          style={{ width: '64rpx', height: '64rpx', flexShrink: 0, borderRadius: '18rpx', backgroundColor: '#E7F4EC' }}
        >
          <MiniIcon name="wrench" size={34} color="#2E9E5B" />
        </View>
        <View className="flex-1" style={{ minWidth: 0 }}>
          <Text style={{ display: 'block', fontSize: '30rpx', fontWeight: 700, lineHeight: 1.5, color: '#1A2230' }}>
            {disclosure.projectName}
          </Text>
          <View className="flex items-center" style={{ gap: '12rpx', marginTop: '8rpx', flexWrap: 'wrap' }}>
            <Text style={{ fontSize: '22rpx', color: '#8A93A2' }}>{disclosure.projectNo}</Text>
            <Text style={{ padding: '4rpx 12rpx', borderRadius: '8rpx', fontSize: '21rpx', color: '#1E593B', backgroundColor: '#E7F4EC' }}>
              {PROJECT_STATUS_LABEL[disclosure.status]}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ marginTop: '24rpx', padding: '18rpx 20rpx', borderRadius: '14rpx', backgroundColor: '#F4F7FB' }}>
        <Text style={{ display: 'block', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.65 }}>
          第 {plan.versionNo} 版方案已于 {dateTime(plan.lockedAt)} 锁定。以下内容为当前有效版本，后续按工程项目推进。
        </Text>
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>问题与维修方案</SectionTitle>
        <RichTextBlock title="方案正文" html={plan.planDescription} />
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>工程明细</SectionTitle>
        {plan.items.map((item, index) => (
          <View key={item.itemId} style={{ marginTop: '20rpx', paddingTop: index === 0 ? 0 : '20rpx', borderTop: index === 0 ? 'none' : '1rpx solid #ECEEF2' }}>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <View className="flex-1">
                <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 600, color: '#1A2230' }}>
                  第 {index + 1} 项 · {item.workContent}
                </Text>
                <Text style={{ display: 'block', marginTop: '7rpx', fontSize: '22rpx', color: '#687384' }}>
                  {item.locationText || '项目范围内'} · {item.quantity} {item.unit} × ¥{money(item.estimatedUnitPrice)}
                </Text>
              </View>
              <Text style={{ fontSize: '25rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>
                ¥{money(item.estimatedAmount)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>资金与分摊</SectionTitle>
        <View className="flex" style={{ flexWrap: 'wrap', marginTop: '10rpx' }}>
          <InfoCell label="参考预算" value={`¥${money(plan.budgetTotal)}`} />
          <InfoCell label="资金来源" value={disclosure.fundSource === 'BUILDING_MAINTENANCE_FUND' ? '楼栋维修资金' : '小区公共维修资金'} />
          <InfoCell label="工程范围" value={projectScope(disclosure)} />
          <InfoCell label="治理路径" value={disclosure.governancePath === 'BUILDING_REPAIR_DECISION' ? '楼栋维修共同决定' : '业主大会表决'} />
          <InfoCell label="分摊方式" value={plan.allocationRuleType === 'BY_BUILDING_AREA' ? '按建筑面积' : '按房屋均摊'} />
          <InfoCell label="分摊房屋" value={`${plan.allocationSummary.roomCount} 户`} />
          <InfoCell label="涉及业主" value={`${plan.allocationSummary.ownerCount} 人`} />
          <InfoCell label="汇总面积" value={`${plan.allocationSummary.totalBuildArea} ㎡`} />
        </View>
        <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
          {plan.allocationRuleDescription}
        </Text>
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>实施要求</SectionTitle>
        <View className="flex" style={{ flexWrap: 'wrap', marginTop: '10rpx' }}>
          <InfoCell label="施工单位选择" value={SUPPLIER_SELECTION_LABEL[plan.supplierSelectionMethod]} />
          <InfoCell label="计划工期" value={`${plan.plannedStartDate} 至 ${plan.plannedCompletionDate}`} />
        </View>
        {plan.selectedSupplier && (
          <View style={{ marginTop: '16rpx', padding: '18rpx 20rpx', borderTop: '1rpx solid #DDE6F2', borderBottom: '1rpx solid #DDE6F2', backgroundColor: '#F6F9FD' }}>
            <View className="flex items-start justify-between" style={{ gap: '16rpx' }}>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 700, color: '#1A2230' }}>
                  中选施工单位：{plan.selectedSupplier.supplierName}
                </Text>
                <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '22rpx', color: '#687384' }}>
                  {SUPPLIER_SELECTION_LABEL[plan.selectedSupplier.selectionMethod]} · 报价记录 #{plan.selectedSupplier.quoteId}
                </Text>
              </View>
              <Text style={{ fontSize: '26rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>
                ¥{money(plan.selectedSupplier.quoteAmount)}
              </Text>
            </View>
            {plan.selectedSupplier.quoteSummary && (
              <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
                报价说明：{plan.selectedSupplier.quoteSummary}
              </Text>
            )}
            {(plan.selectedSupplier.constructionPeriodDays != null || plan.selectedSupplier.warrantyDays != null) && (
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
                报价工期：{plan.selectedSupplier.constructionPeriodDays ?? '-'} 天 · 报价质保：{plan.selectedSupplier.warrantyDays ?? '-'} 天
              </Text>
            )}
            {plan.selectedSupplier.recommendationReason && (
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
                中选说明：{plan.selectedSupplier.recommendationReason}
              </Text>
            )}
            {plan.selectedSupplier.insufficientQuoteReason && (
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
                有效报价不足说明：{plan.selectedSupplier.insufficientQuoteReason}
              </Text>
            )}
            {(plan.selectedSupplier.quoteLines?.length ?? 0) > 0 && (
              <View style={{ marginTop: '18rpx', paddingTop: '18rpx', borderTop: '1rpx solid #DDE6F2' }}>
                <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 700, color: '#303947' }}>中选报价明细</Text>
                {plan.selectedSupplier.quoteLines?.map((line, index) => (
                  <View key={`${line.projectItemId}-${line.lineNo}`} style={{ marginTop: '16rpx', paddingTop: index === 0 ? 0 : '16rpx', borderTop: index === 0 ? 'none' : '1rpx solid #E5EBF3' }}>
                    <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                      <View className="flex-1" style={{ minWidth: 0 }}>
                        <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 600, color: '#303947' }}>
                          {projectItemOrdinalById.has(line.projectItemId)
                            ? `第 ${projectItemOrdinalById.get(line.projectItemId)} 项 · ${line.itemName}`
                            : line.itemName}
                        </Text>
                        <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#687384', lineHeight: 1.55 }}>
                          {[line.specificationModel, line.brand].filter(Boolean).join(' · ') || '按报价原件执行'}
                        </Text>
                        <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '21rpx', color: '#8A93A2' }}>
                          {line.quantity} {line.unit} × ¥{money(line.taxIncludedUnitPrice)} · 税率 {line.taxRate}%
                        </Text>
                      </View>
                      <Text style={{ fontSize: '23rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>¥{money(line.taxIncludedAmount)}</Text>
                    </View>
                    {line.remark && <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#8A93A2', lineHeight: 1.55 }}>{line.remark}</Text>}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        {plan.supplierSelectionReason && (
          <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
            选择理由：{plan.supplierSelectionReason}
          </Text>
        )}
        <RichTextBlock title="施工管理要求" html={plan.constructionManagementRequirements} />
        <RichTextBlock title="安全要求" html={plan.safetyRequirements} />
        {plan.evidenceRequirements.length > 0 && (
          <View style={{ marginTop: '22rpx' }}>
            <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 600, color: '#5A6677' }}>过程资料要求</Text>
            <View className="flex" style={{ flexWrap: 'wrap', gap: '12rpx', marginTop: '12rpx' }}>
              {plan.evidenceRequirements.map((requirement) => (
                <Text
                  key={`${requirement.stage}-${requirement.description}`}
                  style={{ padding: '7rpx 12rpx', borderRadius: '8rpx', fontSize: '21rpx', color: '#425069', backgroundColor: '#F1F4F8' }}
                >
                  {EVIDENCE_STAGE_LABEL[requirement.stage]}{requirement.required ? ' · 必须' : ''}
                </Text>
              ))}
            </View>
          </View>
        )}
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>验收与质保</SectionTitle>
        <Text style={{ display: 'block', marginTop: '18rpx', fontSize: '24rpx', lineHeight: 1.7, color: '#303947' }}>
          {plan.acceptanceMethod}
        </Text>
        {plan.affectedOwnerScopeDescription && (
          <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
            受影响业主范围：{plan.affectedOwnerScopeDescription}
          </Text>
        )}
        {ownerAcceptanceRule && (
          <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
            通过规则：{ownerAcceptanceRule}
          </Text>
        )}
        <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677' }}>
          质保期：{plan.warrantyDays} 天
        </Text>
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>结算与付款</SectionTitle>
        <View className="flex" style={{ flexWrap: 'wrap', marginTop: '10rpx' }}>
          <InfoCell label="结算方式" value={plan.settlementMethod === 'ACTUAL_QUANTITY' ? '按实际工程量' : '固定总价'} />
          <InfoCell label="审价要求" value={plan.priceReviewRequired ? '签约或完工需审价' : '本方案未要求审价'} />
        </View>
        {plan.paymentMilestones.map((milestone, index) => (
          <View key={milestone.type} className="flex items-start" style={{ gap: '16rpx', marginTop: '16rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{ width: '42rpx', height: '42rpx', flexShrink: 0, borderRadius: '21rpx', backgroundColor: '#EAF1FB' }}
            >
              <Text style={{ fontSize: '21rpx', fontWeight: 700, color: '#1B4F9C' }}>{index + 1}</Text>
            </View>
            <View className="flex-1">
              <Text style={{ display: 'block', fontSize: '24rpx', fontWeight: 600, color: '#303947' }}>
                {PAYMENT_LABEL[milestone.type]} · 累计不超过 {ratio(milestone.maximumContractRatio)}
              </Text>
              <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#8A93A2', lineHeight: 1.55 }}>
                资料：{milestone.requiredEvidenceCodes.map((code) => EVIDENCE_CODE_LABEL[code] ?? code).join('、')}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {plan.attachments.length > 0 && (
        <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
          <SectionTitle>方案附件</SectionTitle>
          {plan.attachments.map((attachment, index) => (
            <View
              key={attachment.attachmentId}
              className="flex items-center"
              style={{ gap: '14rpx', marginTop: '18rpx', paddingTop: index === 0 ? 0 : '18rpx', borderTop: index === 0 ? 'none' : '1rpx solid #ECEEF2' }}
            >
              <MiniIcon name="file" size={30} color="#5A6677" />
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', fontSize: '23rpx', color: '#303947' }}>{attachment.originalFileName}</Text>
                <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '20rpx', color: '#8A93A2' }}>
                  {ATTACHMENT_PURPOSE_LABEL[attachment.purpose]} · {fileSize(attachment.fileSize)}
                </Text>
              </View>
              <Button
                size="mini"
                loading={openingAttachmentId === attachment.attachmentId}
                disabled={openingAttachmentId !== null}
                onClick={() => void openAttachment(attachment)}
                style={{ margin: 0, borderRadius: '10rpx', color: '#1B4F9C', borderColor: '#B9CAE4', fontSize: '21rpx' }}
              >
                打开
              </Button>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
