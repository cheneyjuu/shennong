#!/usr/bin/env node

const DEFAULT_BASE_URL = 'http://127.0.0.1:8080/pangu/api/v1'

function usage() {
  console.log(`
Usage:
  PANGU_TOKEN=<jwt> npm run smoke:reminder

Optional env:
  PANGU_API_BASE_URL              default: ${DEFAULT_BASE_URL}
  PANGU_REMINDER_SUBJECT_ID       use a specific subject id; otherwise first task
  PANGU_REMINDER_NOTIFY_UID       when set, POST /notify for this uid
  PANGU_REMINDER_NOTIFY_CHANNEL   PHONE | VISIT | WECHAT, default PHONE
  PANGU_REMINDER_NOTIFY_NOTE      note sent with /notify

The smoke is read-only unless PANGU_REMINDER_NOTIFY_UID is provided.
`)
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  usage()
  process.exit(0)
}

const token = process.env.PANGU_TOKEN
if (!token) {
  console.error('Missing PANGU_TOKEN. Run with --help for usage.')
  process.exit(2)
}

const baseUrl = (process.env.PANGU_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: options.body == null ? undefined : JSON.stringify(options.body)
  })

  const text = await response.text()
  let envelope
  try {
    envelope = text ? JSON.parse(text) : {}
  } catch (error) {
    throw new Error(`${path} returned non-JSON status=${response.status}: ${text.slice(0, 200)}`)
  }

  if (response.status === 401) {
    throw new Error(`${path} unauthorized: token expired or not a SYS_USER worker token`)
  }
  if (!response.ok || envelope.code !== 200) {
    throw new Error(`${path} failed status=${response.status} code=${envelope.code} msg=${envelope.msg || ''}`)
  }
  return envelope.data
}

function assertArray(value, label) {
  if (!Array.isArray(value)) {
    throw new Error(`${label} expected array, got ${typeof value}`)
  }
}

function assertTaskShape(task) {
  for (const field of ['subjectId', 'subjectTitle', 'subjectType', 'voteEndAt', 'totalCount', 'pendingCount']) {
    if (!(field in task)) {
      throw new Error(`task missing field ${field}`)
    }
  }
}

function assertPendingOwnerShape(owner) {
  for (const field of ['uid', 'nickName', 'phoneMasked', 'buildingId', 'roomId', 'notified', 'notifiedAt']) {
    if (!(field in owner)) {
      throw new Error(`pending owner missing field ${field}`)
    }
  }
}

async function main() {
  console.log(`[smoke] baseUrl=${baseUrl}`)

  const tasks = await request('/reminder/tasks')
  assertArray(tasks, 'tasks')
  tasks.forEach(assertTaskShape)
  console.log(`[smoke] GET /reminder/tasks ok, count=${tasks.length}`)

  const subjectId = Number(process.env.PANGU_REMINDER_SUBJECT_ID || tasks[0]?.subjectId)
  if (!Number.isInteger(subjectId) || subjectId <= 0) {
    console.log('[smoke] no reminder task returned; skip pending owners and notify')
    return
  }

  const pending = await request(`/reminder/tasks/${subjectId}/pending`)
  assertArray(pending, 'pending owners')
  pending.forEach(assertPendingOwnerShape)
  console.log(`[smoke] GET /reminder/tasks/${subjectId}/pending ok, count=${pending.length}`)

  const notifyUid = process.env.PANGU_REMINDER_NOTIFY_UID
  if (!notifyUid) {
    console.log('[smoke] PANGU_REMINDER_NOTIFY_UID not set; skip POST /notify')
    return
  }

  const uid = Number(notifyUid)
  if (!Number.isInteger(uid) || uid <= 0) {
    throw new Error('PANGU_REMINDER_NOTIFY_UID must be a positive integer')
  }
  const channel = process.env.PANGU_REMINDER_NOTIFY_CHANNEL || 'PHONE'
  if (!['PHONE', 'VISIT', 'WECHAT'].includes(channel)) {
    throw new Error('PANGU_REMINDER_NOTIFY_CHANNEL must be PHONE, VISIT, or WECHAT')
  }

  await request(`/reminder/tasks/${subjectId}/notify`, {
    method: 'POST',
    body: {
      uid,
      channel,
      note: process.env.PANGU_REMINDER_NOTIFY_NOTE || 'smoke real reminder endpoint'
    }
  })
  console.log(`[smoke] POST /reminder/tasks/${subjectId}/notify ok, uid=${uid}, channel=${channel}`)
}

main().catch((error) => {
  console.error(`[smoke] failed: ${error.message}`)
  process.exit(1)
})
