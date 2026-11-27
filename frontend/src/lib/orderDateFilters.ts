import {
	getLocalDateOffset,
	getLocalToday,
	toLocalDateString,
} from '@/lib/localDate'
import { OrderFilters } from '@/types'

export type WorkerDateFilter = 'all' | 'today' | 'yesterday' | 'weekly'

export const WORKER_DATE_FILTER_OPTIONS: Array<{
	value: WorkerDateFilter
	label: string
}> = [
	{ value: 'all', label: 'All time' },
	{ value: 'today', label: 'Today' },
	{ value: 'yesterday', label: 'Yesterday' },
	{ value: 'weekly', label: 'This week' },
]

/** Monday and Sunday of the current week, as YYYY-MM-DD (local time). */
function getThisWeekRange(): { dateFrom: string; dateTo: string } {
	const monday = new Date()
	const day = monday.getDay() // 0 = Sunday
	monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1))
	const sunday = new Date(monday)
	sunday.setDate(monday.getDate() + 6)
	return { dateFrom: toLocalDateString(monday), dateTo: toLocalDateString(sunday) }
}

/**
 * Order-list date params for a quick filter. "This week" is a Monday–Sunday
 * range (delivery dates can be in the future); the API's `date` param only ever matches a single day.
 */
export function getDateFilterParams(
	filter: WorkerDateFilter
): Pick<OrderFilters, 'date' | 'dateFrom' | 'dateTo'> {
	switch (filter) {
		case 'today':
			return { date: getLocalToday() }
		case 'yesterday':
			return { date: getLocalDateOffset(-1) }
		case 'weekly':
			return getThisWeekRange()
		default:
			return {}
	}
}
