import api from './client'

const buildLogParams = ({
  page = 1,
  status,
  search,
  leadId,
  mobile,
  templateName,
  stepOrder,
  from,
  to,
  dripId,
} = {}) => {
  const params = { page }
  if (status) params.status = status
  if (search?.trim()) params.search = search.trim()
  if (leadId?.trim()) params.leadId = leadId.trim()
  if (mobile?.trim()) params.mobile = mobile.trim()
  if (templateName?.trim()) params.templateName = templateName.trim()
  if (stepOrder != null && stepOrder !== '') params.stepOrder = Number(stepOrder)
  if (from) params.from = from
  if (to) params.to = to
  if (dripId) params.dripId = dripId
  return params
}

/** GET /drip-logs — all logs with search & filters */
export const listDripLogs = async (options = {}) => {
  const { data } = await api.get('/drip-logs', {
    params: buildLogParams(options),
  })
  return data?.data
}

/** GET /drips/:dripId/logs — logs for one drip */
export const listDripLogsByDrip = async (dripId, options = {}) => {
  const { data } = await api.get(`/drips/${dripId}/logs`, {
    params: buildLogParams(options),
  })
  return data?.data
}

/** GET /drip-logs/:id — single log */
export const getDripLog = async (id) => {
  const { data } = await api.get(`/drip-logs/${id}`)
  return data?.data
}
