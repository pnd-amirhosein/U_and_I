export type DocVariant =
  | 'primary'
  | 'danger'
  | 'success'
  | 'warning'
  | 'neutral'
  | 'info'

export interface DocLink {
  label: string
  path: string
  variant: DocVariant
}

export const docs: DocLink[] = [
  { label: 'AutoComplete', path: '/autocomplete', variant: 'success' },
  { label: 'Badge', path: '/badge', variant: 'primary' },
  { label: 'Breadcrumb', path: '/bread', variant: 'warning' },
  { label: 'Buttons', path: '/button', variant: 'primary' },
  { label: 'Calendar', path: '/calendar', variant: 'primary' },
  { label: 'Cards', path: '/card', variant: 'warning' },
  { label: 'Checkbox', path: '/checkbox', variant: 'success' },
  { label: 'Chips', path: '/chips', variant: 'danger' },
  { label: 'Color picker', path: '/color', variant: 'warning' },
  { label: 'Datepicker', path: '/datepicker', variant: 'danger' },
  { label: 'Dialogue', path: '/dialogue', variant: 'danger' },
  { label: 'Dropdown', path: '/dropdown', variant: 'warning' },
  { label: 'Empty state', path: '/empty', variant: 'success' },
  { label: 'Feed', path: '/feed', variant: 'warning' },
  { label: 'Fonts', path: '/font', variant: 'danger' },
  { label: 'Icons', path: '/icon', variant: 'danger' },
  { label: 'Inputs', path: '/input', variant: 'warning' },
  { label: 'Knob', path: '/knob', variant: 'success' },
  { label: 'Paginator', path: '/paginator', variant: 'primary' },
  { label: 'Progressbar', path: '/progressbar', variant: 'success' },
  { label: 'Radio', path: '/radio', variant: 'danger' },
  { label: 'Sidenav', path: '/sidenav', variant: 'success' },
  { label: 'Slider', path: '/slider', variant: 'danger' },
  { label: 'Snackbar', path: '/snackbar', variant: 'primary' },
  { label: 'Stat', path: '/stat', variant: 'success' },
  { label: 'Stepper', path: '/stepper', variant: 'warning' },
  { label: 'Tab', path: '/tab', variant: 'warning' },
  { label: 'Table', path: '/table', variant: 'success' },
  { label: 'Textarea', path: '/textarea', variant: 'primary' },
  { label: 'Toggle', path: '/toggle', variant: 'primary' },
  { label: 'Tree', path: '/tree', variant: 'danger' },
]