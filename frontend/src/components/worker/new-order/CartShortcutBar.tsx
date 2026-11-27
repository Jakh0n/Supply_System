'use client'

import { Button } from '@/components/ui/button'
import React from 'react'

interface CartShortcutBarProps {
	productCount: number
	totalUnits: number
	onReview: () => void
}

/**
 * Below lg the cart sits under the product list, so this fixed bar keeps the
 * order size visible and jumps to the cart. Hidden on lg+ where the cart is a
 * sticky side column.
 */
export function CartShortcutBar({
	productCount,
	totalUnits,
	onReview,
}: CartShortcutBarProps): React.ReactElement | null {
	if (productCount === 0) return null

	return (
		<div className='fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:hidden'>
			<p className='flex-1 text-sm text-gray-700'>
				<span className='font-semibold text-gray-900'>{productCount}</span>{' '}
				{productCount === 1 ? 'product' : 'products'} · {totalUnits} units
			</p>
			<Button
				onClick={onReview}
				className='h-11 bg-blue-600 px-5 text-base text-white hover:bg-blue-700'
			>
				Review order
			</Button>
		</div>
	)
}
