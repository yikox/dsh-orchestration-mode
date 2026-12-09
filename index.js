import { createRequire } from 'node:module'
import { join } from 'node:path'

// A profile-linked bundle resolves its own dependencies from the checkout.
// Reuse Desktop's shipped Cordis and schema modules instead of loading a second runtime.
const require = process.resourcesPath
  ? createRequire(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'))
  : createRequire(import.meta.url)
const { Service } = require('@deepseek-ai/cordis')
const z = require('@deepseek-ai/schemastery')

export default class OrchestrationExecutor extends Service {
  static Config = z.object({
    executor: z.object({
      preset: z.string().pattern(/^(?!(?:orchestration|admin)$)[a-z0-9-]+$/).default('standard'),
      provider: z.string().default(''),
      model: z.string().default(''),
      reasoningEffort: z.string().default(''),
    }).volatile(),
  })

  constructor(ctx, config) {
    super(ctx, 'orchestrationExecutor')
    this.selection = config.executor
  }

  read() {
    return this.selection.get()
  }
}
