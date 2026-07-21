// 关联业务：业主在小程序内浏览维修方案、议事材料等受控附件，不把临时下载地址暴露为业务入口。
import Taro from '@tarojs/taro'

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

function fileTypeFromName(fileName: string): OwnerDocumentFileType | null {
  const normalized = fileName.trim().toLowerCase()
  const extension = normalized.includes('.') ? normalized.split('.').pop() : null
  return extension && extension in FILE_TYPE_LABEL ? extension as OwnerDocumentFileType : null
}

function fileTypeFromContentType(contentType?: string | null): OwnerDocumentFileType | null {
  const normalized = contentType?.split(';', 1)[0]?.trim().toLowerCase()
  return normalized ? CONTENT_TYPE_FILE_TYPE[normalized] ?? null : null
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
  downloadUrl: string
  fileName: string
  contentType?: string | null
}): Promise<void> {
  const fileType = resolveOwnerDocumentFileType(input.fileName, input.contentType)
  let filePath: string
  try {
    const downloaded = await Taro.downloadFile({ url: input.downloadUrl })
    if (downloaded.statusCode < 200 || downloaded.statusCode >= 300) {
      throw new Error('download failed')
    }
    filePath = downloaded.tempFilePath
  } catch {
    throw new Error('文件下载失败，请检查网络后重试')
  }

  try {
    await Taro.openDocument({ filePath, fileType, showMenu: true })
  } catch {
    throw new Error(`${FILE_TYPE_LABEL[fileType]} 文件暂时无法打开，请更新微信后重试`)
  }
}
