'use client'

import { Button } from '@/components/ui/button'
import { Order } from '@/types'
import { Pencil, Trash2 } from 'lucide-react'
import React from 'react'
import { OrderStatusBadge } from './OrderStatusBadge'
import { formatDate, getTotalQuantity } from './utils'

interface WorkerOrderRowProps {
	order: Order
	onView: (order: Order) => void
	/** Shown only for pending orders. */
	onEdit?: (order: Order) => void
	/** Shown only for pending orders. */
	onDelete?: (order: Order) => void
	/** Team views show the branch and who placed the order. */
	showWorker?: boolean
}

/**
 * One order line with direct 44px actions instead of a hidden "⋯" menu.
 * Stacks on phones; one horizontal line from sm upward.
 */
export function WorkerOrderRow({
	order,
	onView,
	onEdit,
	onDelete,
	showWorker = false,
}: WorkerOrderRowProps): React.ReactElement {
	const editable = order.status === 'pending'
	const productCount = order.items.length

	return (
		<li className='flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center'>
			<button
				type='button'
				onClick={() => onView(order)}
				className='min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
			>
				<div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
					<span className='font-mono text-[15px] font-semibold text-gray-900'>
						{order.orderNumber}
					</span>
					<OrderStatusBadge order={order} />
				</div>
				<p className='mt-1 text-sm text-gray-600'>
					Delivery {formatDate(order.requestedDate)} · {productCount}{' '}
					{productCount === 1 ? 'product' : 'products'} · {getTotalQuantity(order)}{' '}
					units
				</p>
				{showWorker && (
					<p className='mt-0.5 text-sm text-gray-500'>
						<span className='font-medium text-gray-700'>{order.branch}</span>
						{order.worker?.username && ` · by ${order.worker.username}`}
					</p>
				)}
			</button>

			<div className='flex shrink-0 items-center gap-2'>
				<Button
					variant='outline'
					onClick={() => onView(order)}
					className='h-11 flex-1 px-4 sm:flex-none'
				>
					View
				</Button>
				{editable && onEdit && (
					<Button
						variant='outline'
						onClick={() => onEdit(order)}
						className='h-11 flex-1 px-4 sm:flex-none'
					>
						<Pencil className='size-4' />
						Edit
					</Button>
				)}
				{editable && onDelete && (
					<Button
						variant='outline'
						onClick={() => onDelete(order)}
						className='size-11 shrink-0 p-0 text-red-600 hover:bg-red-50 hover:text-red-700'
						aria-label={`Delete order ${order.orderNumber}`}
					>
						<Trash2 className='size-5' />
					</Button>
				)}
			</div>
		</li>
	)
}
