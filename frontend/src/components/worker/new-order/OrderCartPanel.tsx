'use client'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Product } from '@/types'
import { AlertCircle, Loader2, ShoppingCart } from 'lucide-react'
import React, { forwardRef, useState } from 'react'
import { QuantityStepper } from './QuantityStepper'

export interface OrderItem {
	product: Product
	quantity: number
}

interface OrderCartPanelProps {
	items: OrderItem[]
	requestedDate: string
	minDate: string
	notes: string
	submitting: boolean
	blockedReason: string | null
	onRequestedDateChange: (date: string) => void
	onNotesChange: (notes: string) => void
	onQuantityChange: (productId: string, quantity: number) => void
	onClear: () => void
	onSubmit: () => void
	title?: string
	submitLabel?: string
	/** Disables submit without a reason line (e.g. edit page with no changes). */
	submitDisabled?: boolean
	/** Muted hint under the submit button when nothing blocks it. */
	hint?: string | null
}

/**
 * Order summary for the New Order screen. On lg+ it is a sticky column whose
 * height is capped to the viewport so the submit button is always reachable
 * on short (≈768px) POS displays; only the item list scrolls.
 */
export const OrderCartPanel = forwardRef<HTMLElement, OrderCartPanelProps>(
	function OrderCartPanel(
		{
			items,
			requestedDate,
			minDate,
			notes,
			submitting,
			blockedReason,
			onRequestedDateChange,
			onNotesChange,
			onQuantityChange,
			onClear,
			onSubmit,
			title = 'Your order',
			submitLabel = 'Submit order',
			submitDisabled = false,
			hint = null,
		},
		ref
	) {
		const [confirmClear, setConfirmClear] = useState(false)
		const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0)

		return (
			<aside
				ref={ref}
				className='flex scroll-mt-20 flex-col rounded-xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]'
				aria-label='Order summary'
			>
				<div className='flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-3'>
					<div>
						<h2 className='text-lg font-semibold text-gray-900'>{title}</h2>
						<p className='text-sm text-gray-500'>
							{items.length === 0
								? 'No products yet'
								: `${items.length} ${items.length === 1 ? 'product' : 'products'} · ${totalUnits} units`}
						</p>
					</div>
					{items.length > 0 && (
						<Button
							variant='ghost'
							onClick={() => setConfirmClear(true)}
							className='h-11 px-3 text-red-600 hover:bg-red-50 hover:text-red-700'
						>
							Clear
						</Button>
					)}
				</div>

				<div className='space-y-1.5 border-b border-gray-200 px-4 py-3'>
					<Label htmlFor='requested-date' className='text-sm text-gray-700'>
						Delivery date
					</Label>
					<Input
						id='requested-date'
						type='date'
						value={requestedDate}
						min={minDate}
						onChange={e => onRequestedDateChange(e.target.value)}
						className='h-11 text-base'
					/>
				</div>

				<div className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
					{items.length === 0 ? (
						<div className='flex flex-col items-center px-4 py-8 text-center text-gray-500'>
							<ShoppingCart className='mb-2 size-8 text-gray-300' />
							<p className='text-sm'>Tap “Add” on a product to start this order.</p>
						</div>
					) : (
						<ul className='divide-y divide-gray-100'>
							{items.map(item => (
								<li
									key={item.product._id}
									className='flex items-center gap-3 px-4 py-2.5'
								>
									<div className='min-w-0 flex-1'>
										<p className='line-clamp-2 text-[15px] font-medium leading-snug text-gray-900'>
											{item.product.name}
										</p>
										<p className='text-sm text-gray-500'>{item.product.unit}</p>
									</div>
									<QuantityStepper
										value={item.quantity}
										min={0}
										label={item.product.name}
										onChange={q => onQuantityChange(item.product._id, q)}
									/>
								</li>
							))}
						</ul>
					)}
				</div>

				<div className='space-y-3 border-t border-gray-200 px-4 py-3'>
					<div className='space-y-1.5'>
						<Label htmlFor='order-notes' className='text-sm text-gray-700'>
							Notes <span className='font-normal text-gray-400'>(optional)</span>
						</Label>
						<textarea
							id='order-notes'
							placeholder='Anything the warehouse should know'
							value={notes}
							onChange={e => onNotesChange(e.target.value)}
							rows={2}
							className='w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
						/>
					</div>

					<Button
						onClick={onSubmit}
						disabled={Boolean(blockedReason) || submitting || submitDisabled}
						className='h-12 w-full bg-blue-600 text-base font-semibold text-white hover:bg-blue-700'
					>
						{submitting ? (
							<>
								<Loader2 className='size-5 animate-spin' />
								Submitting…
							</>
						) : (
							submitLabel
						)}
					</Button>
					{blockedReason && (
						<p className='flex items-center justify-center gap-1.5 text-sm text-gray-500'>
							<AlertCircle className='size-4 shrink-0' />
							{blockedReason}
						</p>
					)}
					{!blockedReason && hint && (
						<p className='text-center text-sm text-gray-500'>{hint}</p>
					)}
				</div>

				<AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>Clear this order?</AlertDialogTitle>
							<AlertDialogDescription>
								All {items.length} products will be removed from this order.
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel className='h-11'>Keep order</AlertDialogCancel>
							<AlertDialogAction
								onClick={onClear}
								className='h-11 bg-red-600 text-white hover:bg-red-700'
							>
								Clear order
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</aside>
		)
	}
)
