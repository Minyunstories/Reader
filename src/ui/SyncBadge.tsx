import { Link } from 'react-router-dom'
import { syncLabel, useSync } from '../sync/SyncProvider'
import { Icon, type IconName } from './Icon'

export function SyncBadge() {
  const sync = useSync()
  if (!sync) return null
  const { state, errorKind } = sync
  const icon: IconName = state === 'unconfigured' ? 'cloudDash' : state === 'offline' ? 'cloudOff' : state === 'error' ? 'alert' : state === 'idle' ? 'cloudCheck' : 'sync'
  const label = syncLabel(state, errorKind)
  if (state === 'unconfigured' || state === 'error') {
    return (
      <Link to="/einstellungen" className={`sync-badge sync-${state}`} title={label} aria-label={label}>
        <Icon name={icon} size={18} />
      </Link>
    )
  }
  return (
    <button className={`sync-badge sync-${state}`} title={label} aria-label={`${label}. Jetzt synchronisieren`} onClick={sync.syncNow}>
      <Icon name={icon} size={18} />
    </button>
  )
}
