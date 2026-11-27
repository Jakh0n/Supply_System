'use client'

import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { ProductThumbnail } from '@/components/ui/ProductImage'
import { ordersApi } from '@/lib/api'
import { getPrimaryImage } from '@/lib/imageUtils'
import { getCategoryDisplayName } from '@/lib/orderCategories'
import { Order, SubmitOrderReceiptInput } from '@/types'
import { Package, Pencil, Trash2 } from 'lucide-react'
import React from 'react'
import OrderReceiptCheck from './OrderReceiptCheck'
import { OrderStatusBadge } from './OrderStatusBadge'
import { formatDate, getTotalQuantity } from './utils'

interface OrderDetailsModalProps {
	order: Order | null
	isOpen: boolean
	onClose: () => void
	/** When set, pending orders show an Edit button. */
	onEdit?: (order: Order) => void
	/** When set, pending orders show a Delete button. */
	onDelete?: (order: Order) => void
	/** When set, the receipt check is shown and reports the updated order. */
	onOrderUpdated?: (order: Order) => void
	/** Receipt endpoint; drink orders pass their own. */
	submitReceipt?: SubmitReceipt
	/** Dialog title prefix, e.g. "Drink order". */
	title?: string
}

function Detail({
	label,
	children,
}: {
	label: string
	children: React.ReactNode
}): React.ReactElement {
	return (
		<div className='min-w-0'>
			<dt className='text-sm text-gray-500'>{label}</dt>
			<dd className='mt-0.5 truncate text-[15px] font-medium text-gray-900'>
				{children}
			</dd>
		</div>
	)
}

export type SubmitReceipt = (
	orderId: string,
	input: SubmitOrderReceiptInput
) => Promise<{ message: string; order: Order }>

/** Default receipt endpoint for supply orders. */
const submitSupplyOrderReceipt: SubmitReceipt = (orderId, input) =>
	ordersApi.submitReceipt(orderId, input)

interface OrderDetailsBodyProps {
	order: Order
	/** When set, the receipt check is shown and reports the updated order. */
	onOrderUpdated?: (order: Order) => void
	/** Receipt endpoint; drink orders pass their own. */
	submitReceipt?: SubmitReceipt
}

/** Order facts, notes, receipt check and item list; shared by dialog and page. */
export function OrderDetailsBody({
	order,
	onOrderUpdated,
	submitReceipt = submitSupplyOrderReceipt,
}: OrderDetailsBodyProps): React.ReactElement {
	return (
		<>
			<dl className='grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3'>
				<Detail label='Branch'>{order.branch}</Detail>
				{order.worker?.username && (
					<Detail label='Placed by'>{order.worker.username}</Detail>
				)}
				<Detail label='Delivery date'>{formatDate(order.requestedDate)}</Detail>
				<Detail label='Created'>{formatDate(order.createdAt)}</Detail>
				<Detail label='Products'>{order.items.length}</Detail>
				<Detail label='Total units'>{getTotalQuantity(order)}</Detail>
				{order.processedBy && (
					<Detail label='Processed by'>{order.processedBy.username}</Detail>
				)}
			</dl>

			{order.notes && (
				<div>
					<h3 className='text-sm text-gray-500'>Order notes</h3>
					<p className='mt-1 rounded-lg bg-gray-50 p-3 text-[15px] text-gray-800'>
						{order.notes}
					</p>
				</div>
			)}

			{order.adminNotes && (
				<div>
					<h3 className='text-sm text-gray-500'>Warehouse notes</h3>
					<p className='mt-1 rounded-lg border-l-4 border-blue-400 bg-blue-50 p-3 text-[15px] text-gray-800'>
						{order.adminNotes}
					</p>
				</div>
			)}

			{onOrderUpdated && (
				<OrderReceiptCheck
					order={order}
					onSubmit={input => submitReceipt(order._id, input)}
					onSuccess={updated => onOrderUpdated(updated as Order)}
				/>
			)}

			<div>
				<h3 className='mb-2 text-sm text-gray-500'>
					Items ({order.items.length})
				</h3>
				<ul className='divide-y divide-gray-100 rounded-lg border border-gray-200'>
					{order.items.map((item, index) =>
						item.product ? (
							<li
								key={item.product._id}
								className='flex items-center gap-3 px-3 py-2.5'
							>
								<div className='size-10 shrink-0 overflow-hidden rounded-lg border border-gray-200'>
									<ProductThumbnail
										src={getPrimaryImage(item.product)}
										alt={item.product.name}
										category={item.product.category}
										size='sm'
									/>
								</div>
								<div className='min-w-0 flex-1'>
									<p className='truncate text-[15px] font-medium text-gray-900'>
										{item.product.name}
									</p>
									<p className='truncate text-sm text-gray-500'>
										{getCategoryDisplayName(item.product.category)}
									</p>
								</div>
								<p className='shrink-0 text-[15px] font-semibold tabular-nums text-gray-900'>
									{item.quantity}{' '}
									<span className='font-normal text-gray-500'>
										{item.product.unit}
									</span>
								</p>
							</li>
						) : (
							<li
								key={`deleted-${index}`}
								className='flex items-center gap-3 bg-red-50 px-3 py-2.5'
							>
								<div className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-100'>
									<Package className='size-5 text-red-500' />
								</div>
								<div className='min-w-0 flex-1'>
									<p className='text-[15px] font-medium text-red-700'>
										Product deleted
									</p>
									<p className='text-sm text-red-600'>
										No longer in the catalog
									</p>
								</div>
								<p className='shrink-0 text-[15px] font-semibold text-red-700'>
									{item.quantity}
								</p>
							</li>
						)
					)}
				</ul>
			</div>
		</>
	)
}

const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
	order,
	isOpen,
	onClose,
	onEdit,
	onDelete,
	onOrderUpdated,
	submitReceipt,
	title = 'Order',
}) => {
	if (!order) return null

	const editable = order.status === 'pending'

	return (
		<Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
			<DialogContent className='flex max-h-[90dvh] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl lg:max-w-3xl'>
				<DialogHeader className='border-b px-4 py-4 pr-12 text-left sm:px-6'>
					<DialogTitle className='flex flex-wrap items-center gap-3 text-lg'>
						<span className='font-mono'>
							{title} {order.orderNumber}
						</span>
						<OrderStatusBadge order={order} />
					</DialogTitle>
					<DialogDescription className='sr-only'>
						Order details and current status
					</DialogDescription>
				</DialogHeader>

				<div className='min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6'>
					<OrderDetailsBody
						order={order}
						onOrderUpdated={onOrderUpdated}
						submitReceipt={submitReceipt}
					/>
				</div>

				<div className='flex items-center gap-2 border-t px-4 py-3 sm:px-6'>
					{editable && onDelete && (
						<Button
							variant='outline'
							onClick={() => onDelete(order)}
							className='h-11 px-4 text-red-600 hover:bg-red-50 hover:text-red-700'
						>
							<Trash2 className='size-4' />
							Delete
						</Button>
					)}
					<div className='ml-auto flex gap-2'>
						{editable && onEdit && (
							<Button
								variant='outline'
								onClick={() => onEdit(order)}
								className='h-11 px-4'
							>
								<Pencil className='size-4' />
								Edit
							</Button>
						)}
						<Button onClick={onClose} className='h-11 px-6'>
							Close
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}

export default OrderDetailsModal
