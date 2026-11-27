import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import React from 'react'

interface PaginationProps {
	currentPage: number
	totalPages: number
	totalItems: number
	onPageChange: (page: number) => void
	loading?: boolean
	itemName?: string
}

/** Page numbers to show: first, last, and a window around the current page. */
function getPageWindow(current: number, total: number): Array<number | 'gap'> {
	const pages = new Set([1, total, current - 1, current, current + 1])
	const sorted = [...pages].filter(p => p >= 1 && p <= total).sort((a, b) => a - b)
	const result: Array<number | 'gap'> = []
	sorted.forEach((page, i) => {
		if (i > 0 && page - sorted[i - 1] > 1) result.push('gap')
		result.push(page)
	})
	return result
}

const Pagination: React.FC<PaginationProps> = ({
	currentPage,
	totalPages,
	totalItems,
	onPageChange,
	loading = false,
	itemName = 'items',
}) => {
	if (totalPages <= 1) return null

	return (
		<nav
			className='flex flex-col items-center justify-between gap-3 border-t border-gray-200 px-4 pt-4 sm:flex-row'
			aria-label='Pagination'
		>
			<p className='text-sm text-gray-500'>
				Page {currentPage} of {totalPages} · {totalItems} {itemName}
			</p>
			<div className='flex items-center gap-1.5'>
				<Button
					variant='outline'
					disabled={currentPage === 1 || loading}
					onClick={() => onPageChange(currentPage - 1)}
					className='h-11 px-3'
					aria-label='Previous page'
				>
					<ChevronLeft className='size-5' />
					<span className='hidden sm:inline'>Previous</span>
				</Button>

				{getPageWindow(currentPage, totalPages).map((page, i) =>
					page === 'gap' ? (
						<span key={`gap-${i}`} className='px-1 text-gray-400'>
							…
						</span>
					) : (
						<Button
							key={page}
							variant={page === currentPage ? 'default' : 'outline'}
							onClick={() => onPageChange(page)}
							className='size-11 p-0 tabular-nums'
							disabled={loading}
							aria-current={page === currentPage ? 'page' : undefined}
						>
							{page}
						</Button>
					)
				)}

				<Button
					variant='outline'
					disabled={currentPage === totalPages || loading}
					onClick={() => onPageChange(currentPage + 1)}
					className='h-11 px-3'
					aria-label='Next page'
				>
					<span className='hidden sm:inline'>Next</span>
					<ChevronRight className='size-5' />
				</Button>
			</div>
		</nav>
	)
}

export default Pagination
