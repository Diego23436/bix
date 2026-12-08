/** Order, search and dates of the Library. */
import type { LibraryItem } from '../../../shared/ipc'

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'largest', label: 'Largest first' },
  { value: 'name', label: 'Name' },
] as const

export type Sort = (typeof SORTS)[number]['value']

const ORDER: Record<Sort, (a: LibraryItem, b: LibraryItem) => number> = {
  newest: (a, b) => b.modifiedMs - a.modifiedMs,
  oldest: (a, b) => a.modifiedMs - b.modifiedMs,
  largest: (a, b) => b.bytes - a.bytes,
  name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
}

export function arrange(items: readonly LibraryItem[], search: string, sort: Sort): LibraryItem[] {
  const wanted = search.trim().toLowerCase()

  return items.filter((item) => item.name.toLowerCase().includes(wanted)).sort(ORDER[sort])
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Today, 09:36", "Yesterday, 16:10" or "3 Dec, 14:45". */
export function dateText(modifiedMs: number, now: Date): string {
  const date = new Date(modifiedMs)
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  const day = (value: Date): string => value.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)

  if (day(date) === day(now)) {
    return `Today, ${time}`
  }

  if (day(date) === day(yesterday)) {
    return `Yesterday, ${time}`
  }

  const year = date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`

  return `${date.getDate()} ${MONTHS[date.getMonth()]}${year}, ${time}`
}
