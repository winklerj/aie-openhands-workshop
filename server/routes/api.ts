import { Hono } from 'hono'
import type { ApiResponse } from '@shared/types'
import exampleWorkflow, { stepsEvent } from '@server/workflows/example-workflow'
import { DBOS } from '@dbos-inc/dbos-sdk'

const api = new Hono()

// Example API route with typed response
api.get('/hello', (c) => {
  const response: ApiResponse<{ message: string }> = {
    success: true,
    data: { message: 'Hello from Hono API!' },
  }
  return c.json(response)
})

api.get('/hello/:name', (c) => {
  const name = c.req.param('name')
  const response: ApiResponse<{ greeting: string }> = {
    success: true,
    data: { greeting: `Hello, ${name}!` },
  }
  return c.json(response)
})

api.get('/workflow/:taskid', async (c) => {
  const taskid = c.req.param('taskid')
  await DBOS.startWorkflow(exampleWorkflow, {workflowID: taskid})()
  const response: ApiResponse<{ taskid: string }> = {
    success: true,
    data: { taskid },
  }
  return c.json(response)
})

api.get('/last_step/:taskid', async (c) => {
  const taskid = c.req.param('taskid')
  const lastStep = await DBOS.getEvent(taskid, stepsEvent, 0);
  const response: ApiResponse<{ lastStep: string }> = {
    success: true,
    data: { lastStep: (String(lastStep !== null ? lastStep : 0)) },
  }
  return c.json(response)
})

export default api

