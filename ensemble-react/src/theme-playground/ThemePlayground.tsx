import { useEffect, useRef, useState } from 'react'
import { EuiButton, EuiProgressbar } from '@ilecy/ensemble-ui/react'
import {
  createThemePlayground, defaultToken, initialState, overrideValue,
  schemeOptions, themePresets, tokenHint, tokenOptions, readBrandForm, readTypographyForm,
} from './theme-playground'
import './theme-playground.css'

export default function ThemePlayground() {
  const playground = useRef<ReturnType<typeof createThemePlayground> | null>(null)
  const [state, setState] = useState(initialState)
  const [token, setToken] = useState<string>(defaultToken)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const instance = createThemePlayground(document.documentElement)
    playground.current = instance
    setState(instance.getState())
    return () => {
      instance.dispose()
      playground.current = null
    }
  }, [])

  function update(next: typeof initialState | undefined) {
    if (!next) return
    setState(next)
    if (!next.error) setDraft(overrideValue(next, token))
  }

  const entries = Object.entries(state.overrides)
  return (
    <aside className="theme-playground" aria-labelledby="theme-playground-title">
      <details className="playground-disclosure">
        <summary className="playground-summary">
          <span className="playground-summary-text">
            <span className="playground-kicker">Runtime themes</span>
            <span id="theme-playground-title" className="playground-title">Theme playground</span>
          </span>
        </summary>
        <div className="playground-body">
          <p className="playground-note">Changes apply to the entire showcase and remain active when you navigate.</p>
          <div className="playground-group">
            <span className="playground-heading">Appearance</span>
            <div className="playground-schemes" role="group" aria-label="Color scheme">
              {schemeOptions.map(scheme => (
                <button className="playground-control" type="button" key={scheme.value} aria-pressed={state.scheme === scheme.value}
                  onClick={() => update(playground.current?.selectScheme(scheme.value))}>{scheme.label}</button>
              ))}
            </div>
            <p className="playground-note">System follows your OS preference. Switching appearance keeps all token overrides.</p>
          </div>
          <div className="playground-group">
            <span className="playground-heading">Presets</span>
            <div className="playground-presets">
              {themePresets.map(preset => (
                <button className="playground-control" type="button" key={preset.name} aria-pressed={state.preset === preset.name}
                  onClick={() => update(playground.current?.selectPreset(preset.name))}>{preset.name}</button>
              ))}
            </div>
            <p className="playground-note">Selecting a preset replaces the current overrides.</p>
          </div>
          <form className="playground-group" onSubmit={event => { event.preventDefault(); update(playground.current?.applyBrand(readBrandForm(event.currentTarget))) }}>
            <span className="playground-heading">Custom branding</span>
            <div className="playground-brand-colors">
              <label htmlFor="playground-primary">Primary</label>
              <input className="playground-control" type="color" id="playground-primary" name="primary" defaultValue="#0066ff" />
              <label htmlFor="playground-secondary">Secondary</label>
              <input className="playground-control" type="color" id="playground-secondary" name="secondary" defaultValue="#5fbe71" />
            </div>
            <label className="playground-brand-link"><input type="checkbox" name="linkInfo" /> Link Info to Primary</label>
            <label className="playground-brand-link"><input type="checkbox" name="linkSuccess" /> Link Success to Secondary</label>
            <button type="submit" className="playground-control playground-apply">Generate &amp; apply brand</button>
            <p className="playground-note">Replaces token overrides, keeps appearance. Status colors stay independent unless linked. Edit generated shades below; contrast feedback appears in the status message.</p>
          </form>
          <form className="playground-group" onSubmit={event => { event.preventDefault(); update(playground.current?.applyTypography(readTypographyForm(event.currentTarget))) }}>
            <span className="playground-heading">Typography</span>
            <div className="playground-fields">
              <label htmlFor="playground-font-family">Font family stack</label>
              <input className="playground-control" id="playground-font-family" name="fontFamily" placeholder="system-ui, sans-serif (blank = default)" />
              <label htmlFor="playground-font-scale">Size scale (%)</label>
              <input className="playground-control" id="playground-font-scale" name="scale" type="number" min="75" max="150" step="5" defaultValue="100" required />
              <label htmlFor="playground-font-weight">Weight offset</label>
              <input className="playground-control" id="playground-font-weight" name="weightOffset" type="number" min="-200" max="200" step="100" defaultValue="0" required />
            </div>
            <div className="playground-actions">
              <button type="submit" className="playground-control playground-apply">Apply typography</button>
              <button type="button" className="playground-control" onClick={() => update(playground.current?.resetTypography())}>Reset typography</button>
            </div>
            <p className="playground-note">Uses the existing font scale. Other color and radius overrides remain active.</p>
          </form>
          <form className="playground-group" onSubmit={event => { event.preventDefault(); update(playground.current?.setOverride(token, draft)) }}>
            <span className="playground-heading">Token override</span>
            <div className="playground-fields">
              <label htmlFor="playground-token">Token</label>
              <select className="playground-control" id="playground-token" value={token} onChange={event => {
                setToken(event.target.value); setDraft(overrideValue(state, event.target.value))
              }}>
                {tokenOptions.map(option => <option key={option.name} value={option.name}>{option.layer} · {option.name}</option>)}
              </select>
              <label htmlFor="playground-value">CSS value</label>
              <input className="playground-control" id="playground-value" value={draft} placeholder={tokenHint(token)} onChange={event => setDraft(event.target.value)} />
            </div>
            <div className="playground-actions">
              <button type="submit" className="playground-control playground-apply">Apply override</button>
              <button className="playground-control" type="button" onClick={() => update(playground.current?.reset())}>Reset all</button>
            </div>
            <p className="playground-note">Blank removes the token override. Component → semantic → primitive.</p>
            <p className={`playground-status${state.error ? ' is-error' : ''}`} role="status">{state.message}</p>
          </form>
          <div className="playground-group">
            <span className="playground-heading">Applied overrides ({entries.length})</span>
            {entries.length ? <ul className="playground-overrides">
              {entries.map(([name, value]) => <li key={name}>
                <div><code>{name}</code><code>{value}</code></div>
                <button className="playground-control" type="button" aria-label={`Remove ${name}`} onClick={() => update(playground.current?.remove(name))}>Remove</button>
              </li>)}
            </ul> : <p className="playground-note">No overrides. Library defaults are in use.</p>}
          </div>
          <div className="playground-preview">
            <span className="playground-heading">Live EUI preview</span>
            <div className="playground-type-preview">
              <span className="playground-type-title">Design system</span>
              <span>Typography and visual identity</span>
              <span lang="fa" dir="rtl">تایپوگرافی و طراحی رابط کاربری</span>
            </div>
            <EuiButton variant="primary" size="md">Primary action</EuiButton>
            <EuiProgressbar size="md" value={0.65} styleValue="width:100%;" />
            <p className="playground-note">Appearance and token overrides are independent.</p>
          </div>
        </div>
      </details>
    </aside>
  )
}
