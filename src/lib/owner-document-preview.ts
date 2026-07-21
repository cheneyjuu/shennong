// 关联业务：业主在小程序内浏览维修方案、议事材料等受控附件，不把临时下载地址暴露为业务入口。
import Taro from '@tarojs/taro'
import { apiGetArrayBuffer } from './api'

export type OwnerDocumentFileType = 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx'

const CONTENT_TYPE_FILE_TYPE: Record<string, OwnerDocumentFileType> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx'
}

const FILE_TYPE_LABEL: Record<OwnerDocumentFileType, string> = {
  pdf: 'PDF',
  doc: 'Word',
  docx: 'Word',
  xls: 'Excel',
  xlsx: 'Excel'
}

type OwnerPreviewFileType = OwnerDocumentFileType | 'jpg' | 'png' | 'webp'

const CONTENT_TYPE_PREVIEW_FILE_TYPE: Record<string, OwnerPreviewFileType> = {
  ...CONTENT_TYPE_FILE_TYPE,
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}

function fileTypeFromName(fileName: string): OwnerDocumentFileType | null {
  const normalized = fileName.trim().toLowerCase()
  const extension = normalized.includes('.') ? normalized.split('.').pop() : null
  return extension && extension in FILE_TYPE_LABEL ? extension as OwnerDocumentFileType : null
}

function fileTypeFromContentType(contentType?: string | null): OwnerDocumentFileType | null {
  const normalized = contentType?.split(';', 1)[0]?.trim().toLowerCase()
  return normalized ? CONTENT_TYPE_FILE_TYPE[normalized] ?? null : null
}

function previewFileTypeFromName(fileName: string): OwnerPreviewFileType | null {
  const normalized = fileName.trim().toLowerCase()
  const extension = normalized.includes('.') ? normalized.split('.').pop() : null
  if (extension === 'jpeg') return 'jpg'
  return extension && extension in {
    ...FILE_TYPE_LABEL,
    jpg: true,
    png: true,
    webp: true
  } ? extension as OwnerPreviewFileType : null
}

function resolveOwnerPreviewFileType(fileName: string, contentType?: string | null): OwnerPreviewFileType {
  const namedType = previewFileTypeFromName(fileName)
  const normalizedContentType = contentType?.split(';', 1)[0]?.trim().toLowerCase()
  const contentTypeFileType = normalizedContentType
    ? CONTENT_TYPE_PREVIEW_FILE_TYPE[normalizedContentType] ?? null
    : null
  if (namedType && contentTypeFileType && namedType !== contentTypeFileType) {
    throw new Error('文件名称与实际格式不一致，请联系材料提供方重新上传')
  }
  const resolved = contentTypeFileType ?? namedType
  if (!resolved) {
    throw new Error('当前仅支持图片、PDF、Word（doc/docx）和 Excel（xls/xlsx）文件浏览')
  }
  return resolved
}

function writePreviewFile(filePath: string, content: ArrayBuffer): Promise<void> {
  return new Promise((resolve, reject) => {
    Taro.getFileSystemManager().writeFile({
      filePath,
      data: content,
      success: () => resolve(),
      fail: reject
    })
  })
}

/** 从同源受控接口读取附件，并覆盖写入小程序用户目录中的固定预览文件。 */
export async function downloadOwnerFileToLocal(input: {
  requestPath: string
  fileName: string
  contentType?: string | null
}): Promise<string> {
  const fileType = resolveOwnerPreviewFileType(input.fileName, input.contentType)
  const content = await apiGetArrayBuffer(input.requestPath)
  const filePath = `${Taro.env.USER_DATA_PATH}/owner-material-preview.${fileType}`
  try {
    await writePreviewFile(filePath, content)
  } catch {
    throw new Error('材料已下载，但无法保存到本机，请清理微信存储空间后重试')
  }
  return filePath
}

/** 文件名和服务端内容类型共同决定打开方式，二者冲突时拒绝猜测。 */
export function resolveOwnerDocumentFileType(
  fileName: string,
  contentType?: string | null
): OwnerDocumentFileType {
  const namedType = fileTypeFromName(fileName)
  const contentTypeFileType = fileTypeFromContentType(contentType)
  if (namedType && contentTypeFileType && namedType !== contentTypeFileType) {
    throw new Error('文件名称与实际格式不一致，请联系材料提供方重新上传')
  }
  const resolved = contentTypeFileType ?? namedType
  if (!resolved) {
    throw new Error('当前仅支持 PDF、Word（doc/docx）和 Excel（xls/xlsx）文件浏览')
  }
  return resolved
}

/** 受控附件先下载到小程序临时目录，再交给微信原生文档浏览器打开。 */
export async function downloadAndOpenOwnerDocument(input: {
  requestPath: string
  fileName: string
  contentType?: string | null
}): Promise<void> {
  const fileType = resolveOwnerDocumentFileType(input.fileName, input.contentType)
  const filePath = await downloadOwnerFileToLocal(input)

  try {
    await Taro.openDocument({ filePath, fileType, showMenu: true })
  } catch {
    throw new Error(`${FILE_TYPE_LABEL[fileType]} 文件暂时无法打开，请更新微信后重试`)
  }
}
