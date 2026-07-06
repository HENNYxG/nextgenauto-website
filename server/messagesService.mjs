const defaultSecretHeader = 'X-NextGen-Admin-Secret'

function envValue(env, key) {
  return env?.[key] || ''
}

function rowsFromBody(body, preferredKeys = []) {
  if (Array.isArray(body)) return body
  if (!body || typeof body !== 'object') return []
  for (const key of preferredKeys) {
    if (Array.isArray(body[key])) return body[key]
  }
  if (Array.isArray(body.data)) return body.data
  if (Array.isArray(body.rows)) return body.rows
  if (Array.isArray(body.items)) return body.items
  if (Array.isArray(body.result)) return body.result
  return []
}

function clean(value) {
  if (value === null || value === undefined) return ''
  const text = String(value).trim()
  return ['none', 'null', 'undefined', 'n/a', 'na'].includes(text.toLowerCase()) ? '' : text
}

function firstValue(row, keys) {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null && row?.[key] !== '') return row[key]
  }
  return ''
}

function normalizeLanguage(value) {
  const language = clean(value).trim()
  return language ? language : 'English'
}

function normalizeDateTime(value) {
  const text = clean(value)
  if (!text) return ''
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z)?$/)
  if (!match) return text
  const [, year, month, day, hour, minute, second = '00', fraction = '', zone = ''] = match
  return `${year}-${month}-${day}T${hour.padStart(2, '0')}:${minute}:${second}${fraction}${zone}`
}

function normalizeMessage(row, source) {
  const preferredLanguage = firstValue(row, ['preferredLanguage', 'preferred_language', 'Preferred Language'])
  return {
    id: clean(firstValue(row, ['id', 'rowId', 'rowID', '_id'])),
    source,
    deliverySchedule: normalizeDateTime(firstValue(row, ['deliverySchedule', 'delivery_schedule', 'Delivery Schedule'])),
    appointmentDateTime: normalizeDateTime(firstValue(row, ['appointmentDateTime', 'appointment_date_time', 'Appointment Date Time'])),
    message: clean(firstValue(row, ['message', 'Message', 'body', 'text'])),
    messageKey: clean(firstValue(row, ['messageKey', 'message_key', 'Message Key'])),
    clientName: clean(firstValue(row, ['clientName', 'client_name', 'Client Name'])),
    clientPhoneNumber: clean(firstValue(row, ['clientPhoneNumber', 'client_phone_number', 'Client Phone Number'])),
    rID: clean(firstValue(row, ['rID', 'rid', 'RID', 'rId'])),
    locationID: clean(firstValue(row, ['locationID', 'locationId', 'location_id', 'Location ID'])),
    status: clean(firstValue(row, ['status', 'Status'])),
    lastUpdate: normalizeDateTime(firstValue(row, ['lastUpdate', 'last_update', 'Last Update'])),
    messageID: clean(firstValue(row, ['messageID', 'messageId', 'message_id', 'Message ID'])),
    sentAt: normalizeDateTime(firstValue(row, ['sentAt', 'sent_at', 'Sent At'])),
    preferredLanguage: normalizeLanguage(preferredLanguage),
    createdAt: normalizeDateTime(firstValue(row, ['createdAt', 'created_at', 'Created At'])),
    updatedAt: normalizeDateTime(firstValue(row, ['updatedAt', 'updated_at', 'Updated At'])),
  }
}

async function fetchJson(url, env) {
  const headers = { Accept: 'application/json' }
  const secret = envValue(env, 'N8N_MESSAGES_WEBHOOK_SECRET')
  if (secret) headers[envValue(env, 'N8N_MESSAGES_SECRET_HEADER') || defaultSecretHeader] = secret
  const response = await fetch(url, { headers })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw Object.assign(new Error(body?.error || `n8n messages request failed with ${response.status}.`), { statusCode: 502 })
  }
  return body
}

export async function fetchAdminMessagesFromN8n(env) {
  const combinedUrl = envValue(env, 'N8N_MESSAGES_WEBHOOK_URL')
  const queueUrl = envValue(env, 'N8N_MESSAGE_QUEUE_WEBHOOK_URL')
  const archiveUrl = envValue(env, 'N8N_MESSAGE_ARCHIVE_WEBHOOK_URL')

  if (!combinedUrl && (!queueUrl || !archiveUrl)) {
    throw Object.assign(new Error('n8n messages webhook is not configured.'), { statusCode: 503 })
  }

  if (combinedUrl) {
    const body = await fetchJson(combinedUrl, env)
    const queue = rowsFromBody(body, ['queue', 'queued', 'scheduled', 'upcoming', 'messageQueue'])
    const archive = rowsFromBody(body, ['archive', 'sent', 'history', 'messageArchive'])
    return {
      upcoming: queue.map((row) => normalizeMessage(row, 'queue')),
      sent: archive.map((row) => normalizeMessage(row, 'archive')),
      fetchedAt: new Date().toISOString(),
    }
  }

  const [queueBody, archiveBody] = await Promise.all([fetchJson(queueUrl, env), fetchJson(archiveUrl, env)])
  return {
    upcoming: rowsFromBody(queueBody).map((row) => normalizeMessage(row, 'queue')),
    sent: rowsFromBody(archiveBody).map((row) => normalizeMessage(row, 'archive')),
    fetchedAt: new Date().toISOString(),
  }
}
