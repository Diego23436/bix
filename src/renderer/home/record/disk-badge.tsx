import { HardDrive } from 'lucide-react'

import type { DiskInfo } from '../../../shared/ipc'
import { Badge } from '../../ui/badge'
import { ICON } from '../../ui/icon'

const size = (bytes: number): string =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(bytes >= 10 * 1024 ** 3 ? 0 : 1)} GB`
    : `${Math.round(bytes / 1024 ** 2)} MB`

export function DiskBadge({ disk }: { disk: DiskInfo | null }): React.JSX.Element | null {
  if (!disk) {
    return null
  }

  const tone = disk.level === 'full' ? 'rec' : disk.level === 'low' ? 'warning' : 'neutral'

  return (
    <Badge tone={tone} icon={<HardDrive {...ICON} size={12} aria-hidden />}>
      Free {size(disk.freeBytes)}
      {disk.level !== 'ok' && ` · about ${disk.minutes} min`}
    </Badge>
  )
}
