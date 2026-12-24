import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk"

import { createDataKeyStep, revokeDataKeyStep } from "./steps"

/**
 * Never given the key itself, only its hash: what goes through a workflow can
 * end up in the logs or in Redis.
 */
export const createDataKeyWorkflow = createWorkflow(
  "create-data-key",
  function (input: { name: string; hash: string; hint: string; customers: boolean }) {
    return new WorkflowResponse(createDataKeyStep(input))
  }
)

export const revokeDataKeyWorkflow = createWorkflow(
  "revoke-data-key",
  function (input: { id: string }) {
    return new WorkflowResponse(revokeDataKeyStep(input))
  }
)
