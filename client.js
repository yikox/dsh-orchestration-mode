window.__ModuleLoader__.load({
  id: '@local/dsh-orchestration-mode',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'local-orchestration-mode'
    const SLOT = 'plugins.bundle.config'
    const empty = { preset: 'standard', provider: '', model: '', reasoningEffort: '' }
    const routeKey = ({ provider, model }) => provider || model ? JSON.stringify([provider, model]) : ''
    const sameSelection = (a, b) => Object.keys(empty).every(key => a?.[key] === b?.[key])
    const allowedPreset = ({ id, broken }) => broken === undefined && id !== 'orchestration' && id !== 'admin'
    const css = `
      .dsh-orchestration-form { display: grid; gap: 12px; padding: 16px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; color: var(--dsw-alias-label-primary); }
      .dsh-orchestration-form :is(h3,p) { margin: 0; }
      .dsh-orchestration-form h3 { font-size: 15px; }
      .dsh-orchestration-form p { color: var(--dsw-alias-label-secondary); font-size: 13px; }
      .dsh-orchestration-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .dsh-orchestration-fields label { display: grid; gap: 5px; min-width: 0; font-size: 13px; }
      .dsh-orchestration-form :is(select,button) { padding: 7px 10px; min-height: 34px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; }
      .dsh-orchestration-form select { width: 100%; }
      .dsh-orchestration-form :is(select,button):focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .dsh-orchestration-form button:not(:disabled) { cursor: pointer; }
      .dsh-orchestration-form :disabled { opacity: .56; }
      .dsh-orchestration-form button[type=submit]:not(:disabled) { color: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
      .dsh-orchestration-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
      .dsh-orchestration-form [role=alert] { color: var(--dsw-alias-state-error-primary); }
      @media (max-width: 680px) { .dsh-orchestration-fields { grid-template-columns: 1fr; } }
    `
    const labels = {
      zh: {
        title: '执行 Agent 设置', hint: '只影响通过编排专用委派（delegate_execution）新启动的 Agent，不改变主 Agent、原生委派或已启动的 Agent。所选模型会收到委派任务内容。',
        model: '模型', effort: '思考强度', preset: '预设', inheritModel: '跟随主 Agent', inheritEffort: '跟随主 Agent', defaultEffort: '模型默认',
        standard: '标准模式', minimal: '极简模式', ptc: 'PTC 模式', cordis: '创造模式',
        loading: '正在读取模型和预设…', loadFailed: '无法读取模型或预设。', modelsFailed: '无法读取模型目录。', presetsFailed: '无法读取预设列表。',
        partial: '部分模型提供方加载失败，仍可选择其他模型。', unavailable: '当前不可用', readOnly: '当前连接不能保存设置。',
        save: '保存', saving: '正在保存…', saved: '已保存。', refused: '宿主未接受保存。请检查当前设置或更改选择。',
        unknown: '无法确认是否已保存，请先核对已保存值。', unchanged: '已核对，当前设置与草稿不同。', checkFailed: '无法核对，请在连接恢复后再试。',
        conflict: '设置已在别处变更，请丢弃草稿后重新编辑。', discard: '丢弃草稿', check: '核对已保存值', refresh: '刷新选项', retry: '重试',
      },
      en: {
        title: 'Execution Agent settings', hint: 'Applies to future delegate_execution assignments, not the lead, native delegation, or already running Agents. The selected model receives the delegated task content.',
        model: 'Model', effort: 'Reasoning effort', preset: 'Preset', inheritModel: 'Follow the lead', inheritEffort: 'Follow the lead', defaultEffort: 'Model default',
        standard: 'Standard', minimal: 'Minimal', ptc: 'PTC', cordis: 'Creator',
        loading: 'Loading models and presets…', loadFailed: 'Could not load models or presets.', modelsFailed: 'Could not load the model catalog.', presetsFailed: 'Could not load the preset list.',
        partial: 'Some providers did not load. Other models are still available.', unavailable: 'Unavailable', readOnly: 'This connection cannot save settings.',
        save: 'Save', saving: 'Saving…', saved: 'Saved.', refused: 'The Host rejected the save. Check the current settings or change your selection.',
        unknown: 'Save outcome unknown. Check the saved settings first.', unchanged: 'Checked: the saved settings differ from this draft.', checkFailed: 'Could not check. Try again after reconnecting.',
        conflict: 'These settings changed elsewhere. Discard the draft and edit again.', discard: 'Discard draft', check: 'Check saved settings', refresh: 'Refresh choices', retry: 'Retry',
      },
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'remote', 'remote.session', 'remote.agentPresets', 'remote.settings'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, labels))
        const form = ctx.configForms.get(NS)
        const subscribe = listener => form.subscribe(listener)
        const snapshot = () => form.getSnapshot()

        function ExecutionSettings({ t }) {
          const state = React.useSyncExternalStore(subscribe, snapshot)
          const [catalog, setCatalog] = React.useState({ status: 'loading' })
          const [refresh, setRefresh] = React.useState(0)
          const [draft, setDraft] = React.useState(null)
          const [feedback, setFeedback] = React.useState(null)
          const [busy, setBusy] = React.useState(false)
          const pending = React.useRef(null)
          const base = state.value?.executor ?? empty
          const value = draft?.value ?? base
          const stale = draft !== null && draft.revision !== state.revision

          function refreshChoices() {
            setCatalog({ status: 'loading' })
            setRefresh(n => n + 1)
          }

          React.useEffect(() => {
            const disposers = [
              ctx.remote.$on('llm/adapters-updated', refreshChoices),
              ctx.remote.$on('settings/document-updated', refreshChoices),
              ctx.on('connection/reset', () => {
                pending.current = null
                setDraft(null)
                setFeedback(null)
                setBusy(false)
                refreshChoices()
              }),
            ]
            return () => { pending.current = null; disposers.forEach(dispose => dispose()) }
          }, [])

          React.useEffect(() => {
            let current = true
            Promise.all([ctx.remote.session.modelCatalog(), ctx.remote.agentPresets.list()]).then(([models, roster]) => {
              if (!current) return
              if (!models.ok || !roster.ok) {
                setCatalog({ status: 'error', message: models.ok ? 'presetsFailed' : 'modelsFailed' })
                return
              }
              setCatalog({ status: 'ready', groups: models.value.groups, partial: models.value.failures.length > 0,
                presets: roster.value.presets.filter(allowedPreset) })
            }).catch(() => { if (current) setCatalog({ status: 'error', message: 'loadFailed' }) })
            return () => { current = false }
          }, [refresh])

          const route = routeKey(value)
          const groups = catalog.groups ?? []
          const selected = groups.find(group => group.id === value.provider)?.models.find(model => model.id === value.model)
          const efforts = selected?.reasoning?.efforts ?? []
          const defaultEffort = efforts.find(effort => effort.id === selected?.reasoning?.defaultEffort)
          const presets = catalog.presets ?? []
          const validEffort = !value.reasoningEffort || efforts.some(effort => effort.id === value.reasoningEffort)
          const validPreset = presets.some(preset => preset.id === value.preset)
          const needsCheck = feedback === 'unknown' || feedback === 'checkFailed'
          const disabled = busy || state.status !== 'ready' || !state.writable || catalog.status !== 'ready' || stale || needsCheck
          const canSave = !disabled && Number.isSafeInteger(state.revision) && draft !== null && !sameSelection(value, base)
            && (!route || selected !== undefined) && validEffort && validPreset

          function edit(patch) {
            setFeedback(null)
            setDraft(previous => ({ value: { ...(previous?.value ?? base), ...patch }, revision: previous?.revision ?? state.revision }))
          }

          function chooseRoute(event) {
            const raw = event.target.value
            const [provider, model] = raw ? JSON.parse(raw) : ['', '']
            edit({ provider, model, reasoningEffort: '' })
          }

          async function save(event) {
            event.preventDefault()
            if (!canSave) return
            await settle(async () => await form.mutate([{ op: 'set', path: ['executor'], value }], draft.revision)
              ? 'saved' : 'refused', 'unknown')
          }

          async function checkSaved() {
            await settle(async isCurrent => {
              const response = await ctx.remote.settings.describe()
              if (!isCurrent()) return null
              if (!response.ok) return 'checkFailed'
              const saved = response.value.namespaces.find(item => item.ns === NS)
              if (!saved) return 'checkFailed'
              ctx.configForms.describe().acceptView(saved)
              return sameSelection(saved.value.executor, value) ? 'saved' : 'unchanged'
            }, 'checkFailed')
          }

          async function settle(action, failure) {
            if (pending.current !== null) return
            const attempt = {}
            const isCurrent = () => pending.current === attempt
            pending.current = attempt
            setBusy(true)
            setFeedback(null)
            try {
              const outcome = await action(isCurrent)
              if (!isCurrent()) return
              if (outcome === 'saved') setDraft(null)
              setFeedback(outcome)
            } catch {
              if (isCurrent()) setFeedback(failure)
            } finally {
              if (isCurrent()) {
                pending.current = null
                setBusy(false)
              }
            }
          }

          function option(id, text, unavailable = false) {
            return h('option', { key: id, value: id, disabled: unavailable }, text)
          }
          function field(label, props, ...options) {
            return h('label', null, t(label), h('select', props, ...options))
          }
          const note = stale ? 'conflict' : feedback
          const modelUnavailable = route && !selected
          const presetUnavailable = !validPreset
          const effortDefaultLabel = t(route ? 'defaultEffort' : 'inheritEffort')
          return h('form', { className: 'dsh-orchestration-form', onSubmit: save, 'aria-busy': busy },
            h('style', null, css), h('h3', null, t('title')), h('p', null, t('hint')),
            catalog.status === 'loading' && h('p', { role: 'status' }, t('loading')),
            catalog.status === 'error' && h('p', { role: 'alert' }, t(catalog.message)),
            catalog.partial && h('p', { role: 'status' }, t('partial')),
            state.status === 'ready' && !state.writable && h('p', { role: 'status' }, t('readOnly')),
            h('div', { className: 'dsh-orchestration-fields' },
              field('model', { value: route, disabled, onChange: chooseRoute },
                option('', t('inheritModel')),
                ...(modelUnavailable ? [option(route, `${value.model || value.provider} · ${t('unavailable')}`, true)] : []),
                ...groups.map(group => h('optgroup', { key: group.id, label: group.name ?? group.id },
                  group.models.map(model => option(routeKey({ provider: group.id, model: model.id }), `${model.name ?? model.id} · ${group.name ?? group.id}`))))),
              field('effort', { value: value.reasoningEffort, disabled: disabled || (efforts.length === 0 && !value.reasoningEffort),
                onChange: event => edit({ reasoningEffort: event.target.value }) },
                option('', defaultEffort ? `${effortDefaultLabel} · ${defaultEffort.name ?? defaultEffort.id}` : effortDefaultLabel),
                ...(!validEffort ? [option(value.reasoningEffort, `${value.reasoningEffort} · ${t('unavailable')}`, true)] : []),
                ...efforts.map(effort => option(effort.id, effort.name ?? effort.id))),
              field('preset', { value: value.preset, disabled, onChange: event => edit({ preset: event.target.value }) },
                ...(presetUnavailable ? [option(value.preset, catalog.status === 'ready' ? `${value.preset} · ${t('unavailable')}` : value.preset, true)] : []),
                ...presets.map(preset => option(preset.id, preset.name ?? (['standard', 'minimal', 'ptc', 'cordis'].includes(preset.id) ? t(preset.id) : preset.id)))),
            ),
            h('div', { className: 'dsh-orchestration-actions' },
              h('button', { type: 'submit', disabled: !canSave }, t(busy ? 'saving' : 'save')),
              draft && h('button', { type: 'button', disabled: busy, onClick: () => { setDraft(null); setFeedback(null) } }, t('discard')),
              draft && (needsCheck || feedback === 'refused') && h('button', { type: 'button', disabled: busy, onClick: checkSaved }, t('check')),
              h('button', { type: 'button', disabled: busy || catalog.status === 'loading', onClick: refreshChoices }, t(catalog.status === 'error' ? 'retry' : 'refresh')),
              note && h('p', { role: ['saved', 'unchanged'].includes(note) ? 'status' : 'alert' }, t(note))),
          )
        }
        ctx.effect(() => ctx.configForms.whileServed([NS], () => ctx.slots.inject(SLOT, () => ctx.slots.register({
          name: SLOT, key: '@local/dsh-orchestration-mode', locale: NS,
        }, ExecutionSettings))))
      },
    }
  },
})
