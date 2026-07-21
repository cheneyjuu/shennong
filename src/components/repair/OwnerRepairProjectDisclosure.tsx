// 关联业务：向业主披露已锁定维修方案中的点位事实、可信资金切片、可选中选报价及受控附件。
import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import { downloadAndOpenOwnerDocument, downloadOwnerFileToLocal } from '@/lib/owner-document-preview'
import MiniIcon from '@/components/common/MiniIcon'
import {
  type OwnerRepairProjectDisclosure,
  type OwnerRepairPublishedPlan,
  type RepairProjectFundingSourceType,
  type RepairQuoteLineType,
  type RepairWorkPointCauseStatus,
  type RepairWorkPointLocationType
} from '@/lib/repair-project-disclosure'

interface Props {
  disclosure: OwnerRepairProjectDisclosure
  decisionId?: number
}

type PublishedAttachment = OwnerRepairPublishedPlan['attachments'][number]
type PublishedWorkPoint = OwnerRepairPublishedPlan['workPoints'][number]
type PublishedQuoteLine = NonNullable<OwnerRepairPublishedPlan['selectedSupplier']>['quoteLines'][number]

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

const WORK_POINT_LOCATION_LABEL: Record<RepairWorkPointLocationType, string> = {
  REFERENCE_ROOM: '关联房屋位置',
  COMMON_AREA: '公共部位'
}

const WORK_POINT_CAUSE_LABEL: Record<RepairWorkPointCauseStatus, string> = {
  PENDING_INVESTIGATION: '原因待查',
  CONFIRMED: '原因已确认',
  UNCONFIRMED: '原因尚未确认'
}

const FUNDING_SOURCE_LABEL: Record<RepairProjectFundingSourceType, string> = {
  SPECIAL_MAINTENANCE_LEDGER: '专项维修资金账簿',
  PUBLIC_REVENUE_LEDGER: '公共收益账簿',
  LIABLE_PARTY: '责任方承担',
  DEVELOPER_WARRANTY: '建设单位保修',
  OWNER_SELF_FUNDING: '业主自筹'
}

const QUOTE_LINE_TYPE_LABEL: Record<RepairQuoteLineType, string> = {
  MATERIAL_EQUIPMENT: '材料设备',
  LABOR_SERVICE: '人工服务',
  CONSTRUCTION_MEASURE: '施工措施',
  TRANSPORT_CLEANUP: '运输清运',
  OTHER: '其他'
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

function decisionScope(disclosure: OwnerRepairProjectDisclosure): string {
  if (disclosure.scopeType === 'COMMUNITY') return '已核验小区范围'
  if (disclosure.scopeType === 'BUILDING_UNIT') {
    return disclosure.unitName ? `已核验楼栋单元范围 · ${disclosure.unitName}` : '已核验楼栋单元范围'
  }
  return '已核验楼栋范围'
}

function uniqueText(parts: Array<string | null | undefined>): string[] {
  return parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .filter((part, index, all) => all.indexOf(part) === index)
}

function workPointLocation(workPoint: PublishedWorkPoint): string {
  // 房屋和楼栋主键只用于后端权利范围校验，业主端不将内部 ID 伪装成房号或楼号。
  const details = uniqueText([
    workPoint.unitName,
    workPoint.commonAreaName,
    workPoint.spaceName,
    workPoint.orientation,
    workPoint.component,
    workPoint.specificPart
  ])
  const locationType = WORK_POINT_LOCATION_LABEL[workPoint.locationType]
  return details.length > 0 ? `${locationType} · ${details.join(' · ')}` : locationType
}

function workPointQuantity(workPoint: PublishedWorkPoint): string | null {
  if (workPoint.quantity == null || !workPoint.unit) return null
  return `${workPoint.quantity} ${workPoint.unit}`
}

function quoteLineAssociation(line: PublishedQuoteLine): string {
  if (line.workPointId == null) return '项目通用明细'
  return line.workPointName?.trim() || '关联维修点位'
}

export default function OwnerRepairProjectDisclosurePanel({ disclosure, decisionId }: Props) {
  const { plan } = disclosure
  const [openingAttachmentId, setOpeningAttachmentId] = useState<number | null>(null)

  async function openAttachment(attachment: PublishedAttachment) {
    setOpeningAttachmentId(attachment.attachmentId)
    Taro.showLoading({ title: '正在打开资料' })
    try {
      if (!decisionId && !disclosure.workOrderId) throw new Error('当前方案缺少附件访问凭据')
      const requestPath = decisionId
        ? `/me/repair-projects/decisions/${decisionId}/attachments/${attachment.attachmentId}/content`
        : `/me/repair-projects/by-work-order/${Number(disclosure.workOrderId)}/attachments/${attachment.attachmentId}/content`
      if (attachment.contentType.startsWith('image/')) {
        const localPath = await downloadOwnerFileToLocal({
          requestPath,
          fileName: attachment.originalFileName,
          contentType: attachment.contentType
        })
        await Taro.previewImage({ current: localPath, urls: [localPath] })
        return
      }
      await downloadAndOpenOwnerDocument({
        requestPath,
        fileName: attachment.originalFileName,
        contentType: attachment.contentType
      })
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
          第 {plan.versionNo} 版方案已于 {dateTime(plan.lockedAt)} 锁定，当前展示该锁定版本。
        </Text>
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>问题与维修方案</SectionTitle>
        <RichTextBlock title="方案正文" html={plan.planDescription} />
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>维修点位</SectionTitle>
        {plan.workPoints.map((workPoint, index) => {
          const quantity = workPointQuantity(workPoint)
          return (
            <View
              key={workPoint.workPointId}
              style={{ marginTop: '20rpx', paddingTop: index === 0 ? 0 : '22rpx', borderTop: index === 0 ? 'none' : '1rpx solid #ECEEF2' }}
            >
              <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 700, lineHeight: 1.55, color: '#1A2230' }}>
                第 {index + 1} 处 · {workPoint.businessName}
              </Text>
              <Text style={{ display: 'block', marginTop: '7rpx', fontSize: '22rpx', lineHeight: 1.6, color: '#687384' }}>
                {workPointLocation(workPoint)}
              </Text>

              <View style={{ marginTop: '16rpx' }}>
                <Text style={{ display: 'block', fontSize: '22rpx', fontWeight: 600, color: '#5A6677' }}>现场问题</Text>
                <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '24rpx', lineHeight: 1.7, color: '#303947' }}>
                  {workPoint.symptom}
                </Text>
              </View>

              <View className="flex items-center" style={{ gap: '12rpx', marginTop: '14rpx', flexWrap: 'wrap' }}>
                <Text style={{ padding: '5rpx 10rpx', borderRadius: '8rpx', fontSize: '21rpx', color: '#425069', backgroundColor: '#F1F4F8' }}>
                  {WORK_POINT_CAUSE_LABEL[workPoint.causeStatus]}
                </Text>
                {workPoint.causeBasis && (
                  <Text style={{ fontSize: '22rpx', lineHeight: 1.6, color: '#687384' }}>核验依据：{workPoint.causeBasis}</Text>
                )}
              </View>

              <Text style={{ display: 'block', marginTop: '14rpx', fontSize: '24rpx', lineHeight: 1.7, color: '#303947' }}>
                计划措施：{workPoint.proposedMeasure}
              </Text>
              {workPoint.technicalRequirements && (
                <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '22rpx', lineHeight: 1.65, color: '#687384' }}>
                  技术要求：{workPoint.technicalRequirements}
                </Text>
              )}

              {(quantity || workPoint.preliminaryEstimatedAmount != null) && (
                <View className="flex" style={{ flexWrap: 'wrap', marginTop: '8rpx' }}>
                  {quantity && <InfoCell label="初步工程量" value={quantity} />}
                  {workPoint.preliminaryEstimatedAmount != null && (
                    <InfoCell label="点位初步估算" value={`¥${money(workPoint.preliminaryEstimatedAmount)}`} />
                  )}
                </View>
              )}
              {workPoint.estimateSource && (
                <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '21rpx', lineHeight: 1.55, color: '#8A93A2' }}>
                  估算来源：{workPoint.estimateSource}
                </Text>
              )}
            </View>
          )
        })}
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>决定范围与资金</SectionTitle>
        <View className="flex" style={{ flexWrap: 'wrap', marginTop: '10rpx' }}>
          <InfoCell label="锁定方案参考预算" value={`¥${money(plan.budgetTotal)}`} />
          <InfoCell label="已确认决定范围" value={decisionScope(disclosure)} />
        </View>
        {plan.fundingSlices.map((slice, index) => (
          <View
            key={`${slice.sourceType}-${index}`}
            className="flex items-center justify-between"
            style={{ gap: '18rpx', marginTop: '14rpx', paddingTop: index === 0 ? '12rpx' : '16rpx', borderTop: '1rpx solid #ECEEF2' }}
          >
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 600, color: '#303947' }}>
                {FUNDING_SOURCE_LABEL[slice.sourceType]}
              </Text>
              <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '20rpx', color: '#8A93A2' }}>已核定资金切片</Text>
            </View>
            <Text style={{ fontSize: '25rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>
              ¥{money(slice.approvedAmount)}
            </Text>
          </View>
        ))}
      </View>

      <View style={{ marginTop: '30rpx', paddingTop: '28rpx', borderTop: '1rpx solid #ECEEF2' }}>
        <SectionTitle>施工单位与报价</SectionTitle>
        <View className="flex" style={{ flexWrap: 'wrap', marginTop: '10rpx' }}>
          <InfoCell label="方案载明的选择方式" value={SUPPLIER_SELECTION_LABEL[plan.supplierSelectionMethod]} />
        </View>
        {plan.supplierSelectionReason && (
          <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
            选择方式说明：{plan.supplierSelectionReason}
          </Text>
        )}

        {!plan.selectedSupplier && (
          <View style={{ marginTop: '16rpx', padding: '18rpx 0', borderTop: '1rpx solid #ECEEF2', borderBottom: '1rpx solid #ECEEF2' }}>
            <Text style={{ display: 'block', fontSize: '23rpx', lineHeight: 1.65, color: '#687384' }}>
              当前锁定方案未包含中选施工单位或报价结果。
            </Text>
          </View>
        )}

        {plan.selectedSupplier && (
          <View style={{ marginTop: '16rpx', padding: '18rpx 0', borderTop: '1rpx solid #DDE6F2', borderBottom: '1rpx solid #DDE6F2' }}>
            <View className="flex items-start justify-between" style={{ gap: '16rpx' }}>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 700, color: '#1A2230' }}>
                  中选施工单位：{plan.selectedSupplier.supplierName}
                </Text>
                <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '22rpx', color: '#687384' }}>
                  {SUPPLIER_SELECTION_LABEL[plan.selectedSupplier.selectionMethod]} · 报价记录 #{plan.selectedSupplier.quoteId}
                </Text>
              </View>
              <View style={{ flexShrink: 0, textAlign: 'right' }}>
                <Text style={{ display: 'block', fontSize: '26rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>
                  ¥{money(plan.selectedSupplier.quoteAmount)}
                </Text>
                <Text style={{ display: 'block', marginTop: '3rpx', fontSize: '19rpx', color: '#8A93A2' }}>含税总价</Text>
              </View>
            </View>

            <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '22rpx', lineHeight: 1.6, color: '#687384' }}>
              不含税金额 ¥{money(plan.selectedSupplier.amountExcludingTax)} · 税率 {plan.selectedSupplier.taxRate}% · 税额 ¥{money(plan.selectedSupplier.taxAmount)}
            </Text>
            {plan.selectedSupplier.quoteSummary && (
              <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', lineHeight: 1.65, color: '#5A6677' }}>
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

            {plan.selectedSupplier.quoteLines.length > 0 && (
              <View style={{ marginTop: '18rpx', paddingTop: '18rpx', borderTop: '1rpx solid #DDE6F2' }}>
                <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 700, color: '#303947' }}>中选报价明细</Text>
                {plan.selectedSupplier.quoteLines.map((line, index) => (
                  <View
                    key={`${line.workPointId ?? 'general'}-${line.lineNo}`}
                    style={{ marginTop: '16rpx', paddingTop: index === 0 ? 0 : '16rpx', borderTop: index === 0 ? 'none' : '1rpx solid #E5EBF3' }}
                  >
                    <View className="flex items-start justify-between" style={{ gap: '14rpx' }}>
                      <View className="flex-1" style={{ minWidth: 0 }}>
                        <Text style={{ display: 'block', fontSize: '23rpx', fontWeight: 600, lineHeight: 1.55, color: '#303947' }}>
                          {line.lineNo}. {line.itemName}
                        </Text>
                        <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '20rpx', color: '#687384' }}>
                          {quoteLineAssociation(line)} · {QUOTE_LINE_TYPE_LABEL[line.lineType]}
                        </Text>
                        {line.workDescription && (
                          <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', lineHeight: 1.55, color: '#687384' }}>
                            {line.workDescription}
                          </Text>
                        )}
                        {uniqueText([line.specificationModel, line.brand, line.procurementMethod]).length > 0 && (
                          <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', lineHeight: 1.55, color: '#687384' }}>
                            {uniqueText([line.specificationModel, line.brand, line.procurementMethod]).join(' · ')}
                          </Text>
                        )}
                        <Text style={{ display: 'block', marginTop: '4rpx', fontSize: '21rpx', color: '#8A93A2' }}>
                          {line.quantity} {line.unit} × ¥{money(line.taxIncludedUnitPrice)}（含税） · 税率 {line.taxRate}%
                        </Text>
                        <Text style={{ display: 'block', marginTop: '3rpx', fontSize: '20rpx', color: '#8A93A2' }}>
                          不含税单价 ¥{money(line.unitPriceExcludingTax)} · 不含税金额 ¥{money(line.amountExcludingTax)}
                        </Text>
                      </View>
                      <Text style={{ fontSize: '23rpx', fontWeight: 700, color: '#1B4F9C', whiteSpace: 'nowrap' }}>
                        ¥{money(line.taxIncludedAmount)}
                      </Text>
                    </View>
                    {line.remark && (
                      <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#8A93A2', lineHeight: 1.55 }}>
                        {line.remark}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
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
