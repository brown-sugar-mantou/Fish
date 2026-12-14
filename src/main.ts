import { createApp, reactive } from 'vue'
import App from './App.vue'
import { Game } from './game/game'
import { loadOrCreate } from './game/newSave'
import { startAutosave } from './game/autosave'
import { createSaveStatus } from './game/saveStatus'
import { describeStartupError } from './game/startup'
import { LocalSaveStore, defaultStorage } from './storage/localStore'
import { getTheme, themeToCssVars } from './theme/themeConfig'
import { installCursors } from './ui/cursors'
import '@fontsource/huninn/400.css'
import './ui/theme/q.css'

async function boot(): Promise<void> {
  const root = document.getElementById('app')
  if (!root) return

  for (const [name, value] of Object.entries(themeToCssVars(getTheme('ocean-blue')))) {
    document.documentElement.style.setProperty(name, value)
  }

  installCursors(document.documentElement)

  const store = new LocalSaveStore(defaultStorage())
  const now = Date.now()
  let save
  try {
    save = await loadOrCreate(store, now)
  } catch (e) {
    root.textContent = describeStartupError(e)
    root.style.cssText = 'padding:2rem;font:16px system-ui;color:var(--ink)'
    return
  }

  const game = new Game(save, now)
  const status = createSaveStatus((o) => reactive(o) as typeof o)
  startAutosave({
    store,
    getSave: (t) => game.snapshot(t),
    onSaved: status.onSaved,
    onError: (e) => {
      console.error('Autosave failed', e)
      status.onError()
    },
  })
  createApp(App, { game, store, saveStatus: status.state }).mount(root)
}

void boot()
