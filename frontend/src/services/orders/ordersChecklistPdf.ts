import {
	getCategoryDisplayName,
	getCategorySortOrder,
} from '@/lib/orderCategories'
import { Order } from '@/types'
import type jsPDF from 'jspdf'

/**
 * Two printable layouts for one delivery day:
 *
 * - "picking": product × branch matrix (A4 landscape). One row per product,
 *   one column per branch, plus a total. The warehouse picks each product
 *   once and splits it across branches. 9 branches fit on one table width.
 * - "branch": per-branch checklist (A4 portrait) in newspaper columns:
 *   content flows down column 1, then 2, then 3, so no row is half empty.
 *
 * Both merge duplicate products within a branch (several orders on one day)
 * and give every line a checkbox.
 */
export type ChecklistLayout = 'picking' | 'branch'

const MARGIN = 8
const FONT = 'helvetica'

interface ProductLine {
	key: string
	name: string
	unit: string
	category: string
	quantity: number
}

interface BranchSummary {
	branch: string
	orderCount: number
	notes: string[]
	/** Merged product lines, sorted by category then name. */
	lines: ProductLine[]
}

interface CategoryGroup<T> {
	category: string
	items: T[]
}

// ---------------------------------------------------------------------------
// Data shaping
// ---------------------------------------------------------------------------

function sortByCategoryThenName<T extends { category: string; name: string }>(
	list: T[]
): T[] {
	return [...list].sort((a, b) => {
		const byCategory = getCategorySortOrder(a.category) - getCategorySortOrder(b.category)
		if (byCategory !== 0) return byCategory
		const byLabel = getCategoryDisplayName(a.category).localeCompare(
			getCategoryDisplayName(b.category)
		)
		return byLabel !== 0 ? byLabel : a.name.localeCompare(b.name)
	})
}

function groupByCategory<T extends { category: string }>(list: T[]): CategoryGroup<T>[] {
	const groups: CategoryGroup<T>[] = []
	for (const item of list) {
		const label = getCategoryDisplayName(item.category)
		const last = groups[groups.length - 1]
		if (last && last.category === label) last.items.push(item)
		else groups.push({ category: label, items: [item] })
	}
	return groups
}

function toProductLine(item: Order['items'][number]): ProductLine {
	return {
		key: item.product?._id ?? `deleted:${item.product?.name ?? ''}`,
		name: item.product?.name ?? 'Deleted product',
		unit: item.product?.unit ?? 'unit',
		category: item.product?.category ?? 'other',
		quantity: item.quantity,
	}
}

function summarizeBranches(orders: Order[]): BranchSummary[] {
	const byBranch = new Map<string, { orders: Order[]; lines: Map<string, ProductLine> }>()

	for (const order of orders) {
		const entry = byBranch.get(order.branch) ?? {
			orders: [] as Order[],
			lines: new Map<string, ProductLine>(),
		}
		entry.orders.push(order)
		for (const item of order.items) {
			const line = toProductLine(item)
			const existing = entry.lines.get(line.key)
			if (existing) existing.quantity += line.quantity
			else entry.lines.set(line.key, line)
		}
		byBranch.set(order.branch, entry)
	}

	return [...byBranch.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([branch, entry]) => ({
			branch,
			orderCount: entry.orders.length,
			notes: entry.orders
				.map(o => o.notes?.trim())
				.filter((n): n is string => Boolean(n)),
			lines: sortByCategoryThenName([...entry.lines.values()]),
		}))
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

/** Shortens text with "..." so it never runs into the next column. */
function fitText(pdf: jsPDF, text: string, maxWidth: number): string {
	if (pdf.getTextWidth(text) <= maxWidth) return text
	let low = 0
	let high = text.length
	while (low < high) {
		const mid = Math.ceil((low + high) / 2)
		if (pdf.getTextWidth(`${text.slice(0, mid)}...`) <= maxWidth) low = mid
		else high = mid - 1
	}
	return `${text.slice(0, low).trimEnd()}...`
}

function drawCheckbox(pdf: jsPDF, x: number, baselineY: number, size: number): void {
	pdf.setDrawColor(90)
	pdf.setLineWidth(0.2)
	pdf.rect(x, baselineY - size + 0.3, size, size)
}

function formatQuantity(quantity: number): string {
	return Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(1)
}

/** One-line report header; returns the y where content can start. */
function drawReportHeader(
	pdf: jsPDF,
	title: string,
	reportDate: string,
	orders: Order[],
	branchCount: number
): number {
	const pageWidth = pdf.internal.pageSize.getWidth()
	const y = MARGIN + 5
	pdf.setTextColor(0)
	pdf.setFont(FONT, 'bold')
	pdf.setFontSize(15)
	pdf.text(`${title} · ${reportDate}`, MARGIN, y)
	pdf.setFont(FONT, 'normal')
	pdf.setFontSize(9)
	pdf.text(
		`${orders.length} orders · ${branchCount} branches · printed ${new Date().toLocaleString()}`,
		pageWidth - MARGIN,
		y,
		{ align: 'right' }
	)
	pdf.setDrawColor(0)
	pdf.setLineWidth(0.4)
	pdf.line(MARGIN, y + 2.5, pageWidth - MARGIN, y + 2.5)
	return y + 7
}

/** "page / total" on every page, written once the page count is known. */
function drawPageNumbers(pdf: jsPDF, reportDate: string): void {
	// The installed @types/jspdf (v1) predates getNumberOfPages; jsPDF 3 has it.
	const total = (pdf.internal as unknown as { getNumberOfPages(): number }).getNumberOfPages()
	const pageWidth = pdf.internal.pageSize.getWidth()
	const pageHeight = pdf.internal.pageSize.getHeight()
	for (let page = 1; page <= total; page++) {
		pdf.setPage(page)
		pdf.setFont(FONT, 'normal')
		pdf.setFontSize(8.5)
		pdf.setTextColor(110)
		pdf.text(`${reportDate}  ·  ${page} / ${total}`, pageWidth - MARGIN, pageHeight - 4, {
			align: 'right',
		})
	}
	pdf.setTextColor(0)
}

// ---------------------------------------------------------------------------
// Layout 1: picking list (product × branch matrix)
// ---------------------------------------------------------------------------

const PICK = {
	rowHeight: 4.3,
	headerHeight: 10,
	fontSize: 7,
	checkboxCol: 5,
	unitCol: 13,
	totalCol: 13,
	minProductCol: 55,
	minBranchCol: 12,
	maxBranchCol: 24,
}

interface PickRow {
	key: string
	name: string
	unit: string
	category: string
	perBranch: Map<string, number>
	total: number
}

function buildPickRows(branches: BranchSummary[]): PickRow[] {
	const rows = new Map<string, PickRow>()
	for (const summary of branches) {
		for (const line of summary.lines) {
			const row = rows.get(line.key) ?? {
				key: line.key,
				name: line.name,
				unit: line.unit,
				category: line.category,
				perBranch: new Map<string, number>(),
				total: 0,
			}
			row.perBranch.set(summary.branch, (row.perBranch.get(summary.branch) ?? 0) + line.quantity)
			row.total += line.quantity
			rows.set(line.key, row)
		}
	}
	return sortByCategoryThenName([...rows.values()])
}

function renderPickingList(
	pdf: jsPDF,
	orders: Order[],
	branches: BranchSummary[],
	reportDate: string
): void {
	const pageWidth = pdf.internal.pageSize.getWidth()
	const pageHeight = pdf.internal.pageSize.getHeight()
	const usable = pageWidth - 2 * MARGIN
	const fixed = PICK.checkboxCol + PICK.unitCol + PICK.totalCol

	// Split branches into chunks that fit the page width (9 fit in one table).
	const maxPerTable = Math.max(
		1,
		Math.floor((usable - fixed - PICK.minProductCol) / PICK.minBranchCol)
	)
	const chunks: BranchSummary[][] = []
	for (let i = 0; i < branches.length; i += maxPerTable) {
		chunks.push(branches.slice(i, i + maxPerTable))
	}

	const rows = buildPickRows(branches)
	const groups = groupByCategory(rows)
	let y = drawReportHeader(pdf, 'Picking list', reportDate, orders, branches.length)

	chunks.forEach((chunk, chunkIndex) => {
		const branchCol = Math.min(
			PICK.maxBranchCol,
			(usable - fixed - PICK.minProductCol) / chunk.length
		)
		const productCol = usable - fixed - branchCol * chunk.length
		const showTotal = chunks.length === 1 || chunkIndex === chunks.length - 1
		const xProduct = MARGIN + PICK.checkboxCol
		const xUnit = xProduct + productCol
		const xBranch = (i: number) => xUnit + PICK.unitCol + i * branchCol
		const xTotal = xBranch(chunk.length)
		const tableRight = MARGIN + usable
		const bottom = pageHeight - MARGIN - 2

		if (chunkIndex > 0) {
			pdf.addPage()
			y = MARGIN + 2
		}

		const drawTableHeader = () => {
			pdf.setFillColor(35, 35, 35)
			pdf.rect(MARGIN, y, usable, PICK.headerHeight, 'F')
			pdf.setTextColor(255)
			pdf.setFont(FONT, 'bold')
			pdf.setFontSize(7.5)
			pdf.text('Product', xProduct, y + 6.2)
			pdf.text('Unit', xUnit + 1, y + 6.2)
			chunk.forEach((summary, i) => {
				const center = xBranch(i) + branchCol / 2
				pdf.setFont(FONT, 'bold')
				pdf.setFontSize(6.5)
				// Up to two lines so names like "Konkuk University" stay readable.
				const nameLines = (pdf.splitTextToSize(summary.branch, branchCol - 1.5) as string[]).slice(0, 2)
				if (nameLines.length === 2) nameLines[1] = fitText(pdf, nameLines[1], branchCol - 1.5)
				const firstBaseline = nameLines.length === 2 ? y + 3 : y + 4.3
				pdf.text(nameLines, center, firstBaseline, { align: 'center', lineHeightFactor: 1.05 })
				pdf.setFont(FONT, 'normal')
				pdf.setFontSize(5.5)
				pdf.text(
					`${summary.orderCount} ${summary.orderCount === 1 ? 'order' : 'orders'}`,
					center,
					y + 8.6,
					{ align: 'center' }
				)
			})
			if (showTotal) {
				pdf.setFont(FONT, 'bold')
				pdf.setFontSize(7.5)
				pdf.text('Total', xTotal + PICK.totalCol / 2, y + 6.2, { align: 'center' })
			}
			pdf.setTextColor(0)
			y += PICK.headerHeight
		}

		const drawColumnLines = (top: number, height: number) => {
			pdf.setDrawColor(215)
			pdf.setLineWidth(0.15)
			for (let i = 0; i <= chunk.length; i++) {
				pdf.line(xBranch(i), top, xBranch(i), top + height)
			}
			pdf.line(xUnit, top, xUnit, top + height)
		}

		const ensureRoom = (height: number) => {
			if (y + height > bottom) {
				pdf.addPage()
				y = MARGIN + 2
				drawTableHeader()
			}
		}

		drawTableHeader()

		let zebra = false
		groups.forEach(group => {
			// Keep a category label together with at least its first row.
			ensureRoom(PICK.rowHeight * 2)
			pdf.setFillColor(228, 228, 228)
			pdf.rect(MARGIN, y, usable, PICK.rowHeight, 'F')
			pdf.setFont(FONT, 'bold')
			pdf.setFontSize(PICK.fontSize)
			pdf.text(`${group.category} (${group.items.length})`, MARGIN + 1, y + 3)
			y += PICK.rowHeight
			zebra = false

			group.items.forEach(row => {
				ensureRoom(PICK.rowHeight)
				if (zebra) {
					pdf.setFillColor(246, 246, 246)
					pdf.rect(MARGIN, y, usable, PICK.rowHeight, 'F')
				}
				zebra = !zebra
				const baseline = y + 3.1

				drawCheckbox(pdf, MARGIN + 1, baseline, 2.4)
				pdf.setFont(FONT, 'normal')
				pdf.setFontSize(PICK.fontSize)
				pdf.text(fitText(pdf, row.name, productCol - 1.5), xProduct, baseline)
				pdf.setTextColor(90)
				pdf.text(fitText(pdf, row.unit, PICK.unitCol - 1.5), xUnit + 1, baseline)
				pdf.setTextColor(0)

				pdf.setFont(FONT, 'bold')
				chunk.forEach((summary, i) => {
					const qty = row.perBranch.get(summary.branch)
					if (qty) {
						pdf.text(formatQuantity(qty), xBranch(i) + branchCol / 2, baseline, {
							align: 'center',
						})
					}
				})
				if (showTotal) {
					pdf.setFontSize(PICK.fontSize + 0.5)
					pdf.text(formatQuantity(row.total), xTotal + PICK.totalCol / 2, baseline, {
						align: 'center',
					})
				}
				drawColumnLines(y, PICK.rowHeight)
				y += PICK.rowHeight
			})
		})

		pdf.setDrawColor(0)
		pdf.setLineWidth(0.3)
		pdf.line(MARGIN, y, tableRight, y)

		// Branches whose orders carry notes: list them under the table.
		const withNotes = chunk.filter(summary => summary.notes.length > 0)
		if (withNotes.length > 0) {
			y += 4
			pdf.setFontSize(7)
			withNotes.forEach(summary => {
				const text = `${summary.branch}: ${summary.notes.join(' / ')}`
				const lines = pdf.splitTextToSize(text, usable) as string[]
				ensureRoom(lines.length * 3.2)
				pdf.setFont(FONT, 'normal')
				pdf.text(lines, MARGIN, y)
				y += lines.length * 3.2
			})
		}
	})
}

// ---------------------------------------------------------------------------
// Layout 2: branch checklist (newspaper columns)
// ---------------------------------------------------------------------------

const FLOW = {
	// Two wide columns instead of three: room for a readable font size.
	columns: 2,
	gap: 6,
	lineHeight: 5,
	fontSize: 10,
	branchBar: 8,
	categoryHeight: 5.2,
	checkbox: 3.2,
	qtyWidth: 22,
}

interface FlowLine {
	name: string
	unit: string
	category: string
	quantity: number
}

function renderBranchChecklist(
	pdf: jsPDF,
	orders: Order[],
	branches: BranchSummary[],
	reportDate: string
): void {
	const pageWidth = pdf.internal.pageSize.getWidth()
	const pageHeight = pdf.internal.pageSize.getHeight()
	const columnWidth = (pageWidth - 2 * MARGIN - FLOW.gap * (FLOW.columns - 1)) / FLOW.columns
	const bottom = pageHeight - MARGIN - 3
	const nameWidth = columnWidth - FLOW.checkbox - 2 - FLOW.qtyWidth

	let top = drawReportHeader(pdf, 'Branch checklist', reportDate, orders, branches.length)
	let column = 0
	let y = top

	const columnX = () => MARGIN + column * (columnWidth + FLOW.gap)

	const newPage = () => {
		pdf.addPage()
		column = 0
		top = MARGIN + 2
		y = top
	}

	const nextColumn = () => {
		column++
		if (column >= FLOW.columns) newPage()
		else y = top
	}

	const ensureRoom = (height: number) => {
		if (y + height > bottom) nextColumn()
	}

	const drawBar = (title: string, right: string, dark = true) => {
		const x = columnX()
		if (dark) pdf.setFillColor(35, 35, 35)
		else pdf.setFillColor(0, 90, 160)
		pdf.rect(x, y, columnWidth, FLOW.branchBar, 'F')
		pdf.setTextColor(255)
		pdf.setFont(FONT, 'bold')
		pdf.setFontSize(8)
		const rightWidth = pdf.getTextWidth(right)
		pdf.text(right, x + columnWidth - 2, y + 5.3, { align: 'right' })
		pdf.setFontSize(11)
		pdf.text(fitText(pdf, title, columnWidth - rightWidth - 6), x + 2, y + 5.6)
		pdf.setTextColor(0)
		y += FLOW.branchBar + 1.5
	}

	const drawLines = (lines: FlowLine[]) => {
		groupByCategory(lines).forEach(group => {
			ensureRoom(FLOW.categoryHeight + FLOW.lineHeight)
			pdf.setFont(FONT, 'bold')
			pdf.setFontSize(8.5)
			pdf.setTextColor(80)
			pdf.text(group.category.toUpperCase(), columnX(), y + 3.4)
			pdf.setTextColor(0)
			pdf.setDrawColor(170)
			pdf.setLineWidth(0.2)
			pdf.line(columnX(), y + 4.4, columnX() + columnWidth, y + 4.4)
			y += FLOW.categoryHeight

			let zebra = false
			group.items.forEach(line => {
				pdf.setFont(FONT, 'normal')
				pdf.setFontSize(FLOW.fontSize)
				// Long names wrap to a second line instead of being cut off.
				const nameLines = (pdf.splitTextToSize(line.name, nameWidth) as string[]).slice(0, 2)
				if (nameLines.length === 2) nameLines[1] = fitText(pdf, nameLines[1], nameWidth)
				const height = nameLines.length * FLOW.lineHeight + 0.6
				// Content that runs past the column bottom continues at the top of
				// the next column, with no repeated header.
				ensureRoom(height)

				const x = columnX()
				if (zebra) {
					pdf.setFillColor(242, 242, 242)
					pdf.rect(x, y, columnWidth, height, 'F')
				}
				zebra = !zebra
				const baseline = y + 3.9
				drawCheckbox(pdf, x + 0.5, baseline, FLOW.checkbox)
				pdf.setFont(FONT, 'normal')
				pdf.setFontSize(FLOW.fontSize)
				pdf.text(nameLines, x + FLOW.checkbox + 2, baseline, { lineHeightFactor: 1.2 })
				pdf.setFont(FONT, 'bold')
				pdf.setFontSize(FLOW.fontSize + 1)
				pdf.text(
					`${formatQuantity(line.quantity)} ${line.unit}`,
					x + columnWidth - 1,
					baseline,
					{ align: 'right' }
				)
				y += height
			})
		})
	}

	branches.forEach(summary => {
		// Bar + first category + first line must start together.
		ensureRoom(FLOW.branchBar + FLOW.categoryHeight + FLOW.lineHeight * 2)
		drawBar(
			summary.branch,
			`${summary.orderCount} ${summary.orderCount === 1 ? 'order' : 'orders'} · ${summary.lines.length} items`
		)

		if (summary.notes.length > 0) {
			pdf.setFont(FONT, 'italic')
			pdf.setFontSize(9)
			const lines = pdf.splitTextToSize(
				`Note: ${summary.notes.join(' / ')}`,
				columnWidth
			) as string[]
			ensureRoom(lines.length * 4)
			pdf.text(lines, columnX(), y + 3)
			y += lines.length * 4 + 1
		}

		drawLines(summary.lines)
		y += 4
	})

	// Grand total: every product across all branches, on its own page.
	const totals = buildPickRows(branches)
	if (totals.length === 0) return
	newPage()
	drawBar(
		'TOTAL',
		`${totals.length} products`,
		false
	)
	drawLines(totals.map(row => ({
		name: row.name,
		unit: row.unit,
		category: row.category,
		quantity: row.total,
	})))
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export async function generateOrdersChecklistPdf(
	orders: Order[],
	reportDate: string,
	layout: ChecklistLayout = 'picking'
): Promise<void> {
	const { default: JsPDF } = await import('jspdf')
	const pdf = new JsPDF({
		orientation: layout === 'picking' ? 'landscape' : 'portrait',
		unit: 'mm',
		format: 'a4',
	})

	const branches = summarizeBranches(orders)
	if (layout === 'picking') {
		renderPickingList(pdf, orders, branches, reportDate)
	} else {
		renderBranchChecklist(pdf, orders, branches, reportDate)
	}
	drawPageNumbers(pdf, reportDate)

	const prefix = layout === 'picking' ? 'picking-list' : 'branch-checklist'
	pdf.save(`${prefix}-${reportDate}.pdf`)
}
