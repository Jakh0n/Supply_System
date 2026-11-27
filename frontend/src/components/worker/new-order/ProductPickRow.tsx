'use client'

import { ProductThumbnail } from '@/components/ui/ProductImage'
import { ProductSoldOutInlineLabel } from '@/components/worker/ProductSoldOutRow'
import { getPrimaryImage } from '@/lib/imageUtils'
import { cn } from '@/lib/utils'
import { Product } from '@/types'
import React from 'react'

interface ProductPickRowProps {
	product: Product
	available: boolean
	/** Quantity already in the order; highlights the row when > 0. */
	selectedQuantity?: number
	controls: React.ReactNode
}

/**
 * One product line sized for touch POS screens. The same layout works from
 * phones to 1366px terminals, so there is no separate table/card markup.
 */
export function ProductPickRow({
	product,
	available,
	selectedQuantity = 0,
	controls,
}: ProductPickRowProps): React.ReactElement {
	const selected = available && selectedQuantity > 0

	return (
		<li
			className={cn(
				'flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:flex-nowrap sm:px-4',
				selected && 'bg-blue-50/60',
				!available && 'bg-gray-50'
			)}
		>
			<div
				className={cn(
					'flex min-w-0 flex-1 basis-48 items-center gap-3',
					!available && 'opacity-60'
				)}
			>
				<div className='size-12 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white'>
					<ProductThumbnail
						src={getPrimaryImage(product)}
						alt={product.name}
						category={product.category}
						size='sm'
						priority={false}
						className='size-12'
					/>
				</div>
				<div className='min-w-0 flex-1'>
					<p
						className='line-clamp-2 text-[15px] font-medium leading-snug text-gray-900'
						title={product.name}
					>
						{product.name}
					</p>
					<p
						className='mt-0.5 truncate text-sm text-gray-500'
						title={product.description || undefined}
					>
						<span className='font-medium text-gray-700'>{product.unit}</span>
						{product.description ? ` · ${product.description}` : null}
					</p>
				</div>
			</div>
			<div className='ml-auto flex shrink-0 items-center gap-2'>
				{available ? controls : <ProductSoldOutInlineLabel />}
			</div>
		</li>
	)
}
