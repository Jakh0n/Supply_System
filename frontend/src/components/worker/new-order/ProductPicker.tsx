'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isProductAvailable } from '@/components/worker/productAvailability'
import { getCategoryDisplayName } from '@/lib/orderCategories'
import { cn } from '@/lib/utils'
import { Product } from '@/types'
import { Package, Search, X } from 'lucide-react'
import React, { useMemo, useState } from 'react'
import { ProductPickRow } from './ProductPickRow'
import { QuantityStepper } from './QuantityStepper'

const CATEGORY_DISPLAY_ORDER = [
	'frozen-products',
	'main-products',
	'desserts',
	'drinks',
	'vegetables',
	'packaging-materials',
	'cleaning-materials',
]

export function matchesProductSearch(product: Product, term: string): boolean {
	if (!term) return true
	const needle = term.toLowerCase()
	return (
		product.name.toLowerCase().includes(needle) ||
		(product.description?.toLowerCase().includes(needle) ?? false)
	)
}

/** Groups products by category in the order workers expect to see them. */
export function groupProductsByCategory(
	list: Product[]
): Array<[string, Product[]]> {
	const grouped = new Map<string, Product[]>()
	for (const product of list) {
		const bucket = grouped.get(product.category) ?? []
		bucket.push(product)
		grouped.set(product.category, bucket)
	}
	const known = CATEGORY_DISPLAY_ORDER.filter(c => grouped.has(c))
	const rest = [...grouped.keys()]
		.filter(c => !CATEGORY_DISPLAY_ORDER.includes(c))
		.sort()
	return [...known, ...rest].map(c => [c, grouped.get(c)!])
}

interface ProductPickerProps {
	products: Product[]
	/** Current quantity per product id (0 or missing = not in the order). */
	quantityById: Map<string, number>
	onAdd: (product: Product) => void
	onQuantityChange: (productId: string, quantity: number) => void
	/** Sticky offset for the search bar; defaults to just under the navbar. */
	stickyTopClass?: string
}

/**
 * Touch-first product list: pinned search and category chips, grouped rows,
 * and a 44px Add button that turns into a quantity stepper once added.
 */
export function ProductPicker({
	products,
	quantityById,
	onAdd,
	onQuantityChange,
	stickyTopClass = 'top-16',
}: ProductPickerProps): React.ReactElement {
	const [searchTerm, setSearchTerm] = useState('')
	const [categoryFilter, setCategoryFilter] = useState('all')

	const categoryChips = useMemo(
		() =>
			groupProductsByCategory(products).map(([category, list]) => ({
				category,
				count: list.length,
			})),
		[products]
	)

	const groupedProducts = useMemo(
		() =>
			groupProductsByCategory(
				products.filter(
					p =>
						matchesProductSearch(p, searchTerm) &&
						(categoryFilter === 'all' || p.category === categoryFilter)
				)
			),
		[products, searchTerm, categoryFilter]
	)

	const filtersActive = Boolean(searchTerm) || categoryFilter !== 'all'

	return (
		<section
			className='min-w-0 rounded-xl border border-gray-200 bg-white shadow-sm'
			aria-label='Products'
		>
			<div
				className={cn(
					'sticky z-20 space-y-3 rounded-t-xl border-b border-gray-200 bg-white p-3',
					stickyTopClass
				)}
			>
				<div className='relative'>
					<Search className='pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-gray-400' />
					<Input
						type='search'
						placeholder='Search products'
						value={searchTerm}
						onChange={e => setSearchTerm(e.target.value)}
						className='h-11 pl-10 pr-11 text-base [&::-webkit-search-cancel-button]:hidden'
						aria-label='Search products'
					/>
					{searchTerm && (
						<button
							type='button'
							onClick={() => setSearchTerm('')}
							className='absolute right-0 top-0 flex size-11 items-center justify-center text-gray-400 hover:text-gray-700'
							aria-label='Clear search'
						>
							<X className='size-5' />
						</button>
					)}
				</div>
				<div
					className='-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]'
					aria-label='Product categories'
				>
					{[{ category: 'all', count: products.length }, ...categoryChips].map(
						({ category, count }) => {
							const active = categoryFilter === category
							return (
								<button
									key={category}
									type='button'
									aria-pressed={active}
									onClick={() => setCategoryFilter(category)}
									className={cn(
										'flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
										active
											? 'border-blue-600 bg-blue-600 text-white'
											: 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
									)}
								>
									{category === 'all' ? 'All' : getCategoryDisplayName(category)}
									<span
										className={cn(
											'tabular-nums',
											active ? 'text-blue-100' : 'text-gray-400'
										)}
									>
										{count}
									</span>
								</button>
							)
						}
					)}
				</div>
			</div>

			{groupedProducts.length === 0 ? (
				<div className='px-4 py-12 text-center'>
					<Package className='mx-auto mb-3 size-10 text-gray-300' />
					<p className='font-medium text-gray-900'>No products found</p>
					<p className='mt-1 text-sm text-gray-500'>
						{filtersActive
							? 'Try another search or category.'
							: 'No products are available to order yet.'}
					</p>
					{filtersActive && (
						<Button
							variant='outline'
							className='mt-4 h-11'
							onClick={() => {
								setSearchTerm('')
								setCategoryFilter('all')
							}}
						>
							Show all products
						</Button>
					)}
				</div>
			) : (
				groupedProducts.map(([category, list]) => (
					<div key={category}>
						<h3 className='flex items-baseline justify-between border-b border-gray-200 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700'>
							{getCategoryDisplayName(category)}
							<span className='font-normal text-gray-400'>{list.length}</span>
						</h3>
						<ul className='divide-y divide-gray-100'>
							{list.map(product => {
								const available = isProductAvailable(product)
								const quantity = quantityById.get(product._id) ?? 0
								return (
									<ProductPickRow
										key={product._id}
										product={product}
										available={available}
										selectedQuantity={quantity}
										controls={
											quantity > 0 ? (
												<QuantityStepper
													value={quantity}
													min={0}
													label={product.name}
													onChange={q => onQuantityChange(product._id, q)}
												/>
											) : (
												<Button
													variant='outline'
													onClick={() => onAdd(product)}
													className='h-11 w-[138px] border-blue-600 text-base text-blue-700 hover:bg-blue-50 hover:text-blue-800'
												>
													Add
												</Button>
											)
										}
									/>
								)
							})}
						</ul>
					</div>
				))
			)}
		</section>
	)
}
