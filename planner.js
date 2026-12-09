export const name = 'orchestration-planner'
export const inject = ['tools', 'subagents', 'llm', 'agentPresets', 'planMode', 'orchestrationExecutor']

function assertCanDelegate(planMode, parent) {
  const plan = planMode.get(parent)
  if (plan.active || plan.pending === true) throw new Error('Finish plan review and leave plan mode before delegating execution.')
}

export function apply(ctx) {
  // Keep the Standard delegation tools intact. This entry reads the execution
  // settings on each call, so a preference change does not rebuild the preset.
  ctx.tools.register({
    name: 'delegate_execution',
    description: 'Assign approved implementation work to the execution Agent configured in Orchestration mode settings. Returns its name; it reports the result later.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['description', 'prompt'],
      properties: {
        description: { type: 'string', description: 'A short task label in the user’s language.' },
        prompt: { type: 'string', description: 'The task, relevant context, scope, and acceptance checks. The child does not see this conversation.' },
      },
    },
    output: {
      schema: {
        type: 'object', additionalProperties: false, required: ['kind', 'name'],
        properties: { kind: { type: 'string', const: 'activation' }, name: { type: 'string' } },
      },
      render: (_args, value) => [{ type: 'text', text: `Started execution Agent ${value.name}.` }],
      presentationMeta: (_args, value) => ({ kind: value.kind, name: value.name }),
    },
    async execute(args, { agent: parent, signal }) {
      if (!parent || ctx.agentPresets.composedPreset(parent.ctx) !== 'orchestration') {
        throw new Error('This tool requires an active Orchestration mode Agent.')
      }
      const label = typeof args?.description === 'string' ? args.description.trim() : ''
      const prompt = typeof args?.prompt === 'string' ? args.prompt.trim() : ''
      if (!label || !prompt) throw new Error('A task label and a non-empty task are required.')
      assertCanDelegate(ctx.planMode, parent)
      signal.throwIfAborted()

      const { preset, provider, model, reasoningEffort } = ctx.orchestrationExecutor.read()
      if (!preset || preset === 'orchestration' || preset === 'admin') {
        throw new Error('Choose a different preset in Plugins → Installed plugins → Orchestration mode → Execution Agent settings.')
      }
      if (Boolean(provider) !== Boolean(model) || (!model && reasoningEffort)) {
        throw new Error('Choose an execution model before setting its reasoning effort.')
      }
      const chosen = await ctx.agentPresets.resolve(preset)
      if (chosen.broken !== undefined) throw new Error(`Execution preset ${preset} is unavailable: ${chosen.broken}`)
      let agentOptions
      if (provider) {
        agentOptions = { provider, model, reasoningEffort: reasoningEffort || undefined }
        await ctx.llm.resolveCallConfig(agentOptions, signal)
      }

      signal.throwIfAborted()
      assertCanDelegate(ctx.planMode, parent)
      const started = await ctx.subagents.startActivation({
        parent, signal, label, provider: 'spawn', delivery: 'parent',
        agentPreset: chosen.id,
        ...(agentOptions === undefined ? {} : { agentOptions }),
        maxDepth: ctx.subagents.resolveMaxDepth() ?? 1,
        prompt: [{ type: 'text', text: prompt }],
      })
      return { kind: 'activation', name: started.name }
    },
  })
}
