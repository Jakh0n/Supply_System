/**
 * Date helpers that use the device's local calendar day.
 *
 * `new Date().toISOString().split('T')[0]` returns the UTC date. In Korea
 * (UTC+9) that is still *yesterday* between 00:00 and 09:00 local time, so
 * every "today" filter and default order date must go through these helpers.
 */

/** Formats a Date as YYYY-MM-DD using local time. */
export function toLocalDateString(date: Date = new Date()): string {
	const year = date.getFullYear()
	const month = String(date.getMonth() + 1).padStart(2, '0')
	const day = String(date.getDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

/** Today's local date as YYYY-MM-DD. */
export function getLocalToday(): string {
	return toLocalDateString(new Date())
}

/** Local date offset by `days` from today, as YYYY-MM-DD. */
export function getLocalDateOffset(days: number): string {
	const date = new Date()
	date.setDate(date.getDate() + days)
	return toLocalDateString(date)
}

/** Local date of the most recent Sunday (start of week), as YYYY-MM-DD. */
export function getLocalWeekStart(): string {
	const date = new Date()
	date.setDate(date.getDate() - date.getDay())
	return toLocalDateString(date)
}
