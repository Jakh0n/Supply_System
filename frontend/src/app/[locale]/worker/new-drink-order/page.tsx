'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import { CartShortcutBar } from '@/components/worker/new-order/CartShortcutBar'
import {
	OrderCartPanel,
	OrderItem,
} from '@/components/worker/new-order/OrderCartPanel'
import { ProductPicker } from '@/components/worker/new-order/ProductPicker'
import {
	isProductAvailable,
	sortProductsAvailableFirst,
} from '@/components/worker/productAvailability'
import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from '@/i18n/navigation'
import { drinkOrdersApi, productsApi } from '@/lib/api'
import { getLocalToday } from '@/lib/localDate'
import { getWorkerBranch } from '@/lib/workerBranch'
import { Product } from '@/types'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

const DRINK_CATEGORIES = ['drinks', 'beverages']

const NewDrinkOrderPage: React.FC = () => {
	const { user } = useAuth()
	const router = useRouter()
	const tp = useTranslations('worker.products')
	const orderBranch = getWorkerBranch(user)
	const cartRef = useRef<HTMLElement>(null)

	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState('')
	const [submitting, setSubmitting] = useState(false)
	const [requestedDate, setRequestedDate] = useState(getLocalToday)
	const [orderNotes, setOrderNotes] = useState('')
	const [drinkProducts, setDrinkProducts] = useState<Product[]>([])
	const [orderItems, setOrderItems] = useState<OrderItem[]>([])

	// Only the first load shows the spinner; focus refreshes update in place.
	const loadDrinkProducts = useCallback(async () => {
		try {
			const response = await productsApi.getProducts({ active: 'all' })
			setDrinkProducts(
				sortProductsAvailableFirst(
					(response.products || []).filter(product =>
						DRINK_CATEGORIES.includes(product.category)
					)
				)
			)
			setLoadError('')
		} catch (error) {
			console.error('Failed to fetch drink products:', error)
			setLoadError('Failed to load drinks. Check the connection and try again.')
		} finally {
			setLoading(false)
		}
	}, [])

	useEffect(() => {
		loadDrinkProducts()
	}, [loadDrinkProducts])

	useEffect(() => {
		const refresh = () => {
			if (document.visibilityState === 'visible') loadDrinkProducts()
		}
		window.addEventListener('focus', refresh)
		document.addEventListener('visibilitychange', refresh)
		return () => {
			window.removeEventListener('focus', refresh)
			document.removeEventListener('visibilitychange', refresh)
		}
	}, [loadDrinkProducts])

	// Drop drinks that sold out since they were added.
	useEffect(() => {
		if (drinkProducts.length === 0) return
		setOrderItems(prev =>
			prev.filter(item => {
				const latest = drinkProducts.find(p => p._id === item.product._id)
				return latest ? isProductAvailable(latest) : false
			})
		)
	}, [drinkProducts])

	const quantityById = useMemo(() => {
		const map = new Map<string, number>()
		for (const item of orderItems) map.set(item.product._id, item.quantity)
		return map
	}, [orderItems])

	const addDrink = (product: Product) => {
		if (!isProductAvailable(product)) {
			toast.error(tp('outOfStockToast'))
			return
		}
		setOrderItems(prev =>
			prev.some(item => item.product._id === product._id)
				? prev.map(item =>
						item.product._id === product._id
							? { ...item, quantity: item.quantity + 1 }
							: item
					)
				: [...prev, { product, quantity: 1 }]
		)
	}

	const updateQuantity = (productId: string, quantity: number) => {
		setOrderItems(prev =>
			quantity <= 0
				? prev.filter(item => item.product._id !== productId)
				: prev.map(item =>
						item.product._id === productId ? { ...item, quantity } : item
					)
		)
	}

	const blockedReason = !orderBranch
		? 'Your account has no branch — contact an admin'
		: !requestedDate
			? 'Choose a delivery date'
			: orderItems.length === 0
				? 'Add at least one drink'
				: null

	const submitDrinkOrder = async () => {
		if (blockedReason) {
			toast.error(blockedReason)
			return
		}
		try {
			setSubmitting(true)
			await drinkOrdersApi.createDrinkOrder({
				branch: orderBranch,
				requestedDate,
				items: orderItems.map(item => ({
					product: item.product._id,
					quantity: item.quantity,
				})),
				notes: orderNotes || undefined,
			})
			toast.success('Drink order submitted')
			router.push('/worker/drink-orders')
		} catch (error) {
			console.error('Create drink order error:', error)
			toast.error('Failed to create drink order')
		} finally {
			setSubmitting(false)
		}
	}

	const totalUnits = orderItems.reduce((sum, item) => sum + item.quantity, 0)

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4 pb-24 lg:pb-0'>
					<div className='flex items-center justify-between gap-3'>
						<div className='min-w-0'>
							<h1 className='text-2xl font-bold text-gray-900'>New drink order</h1>
							<p className='truncate text-sm text-gray-500'>
								Separate from supply orders · {orderBranch || 'No branch'}
							</p>
						</div>
						<Button
							variant='outline'
							onClick={() => router.push('/worker/drink-orders')}
							className='h-11 shrink-0 px-4'
						>
							Drink orders
						</Button>
					</div>

					{loadError && (
						<div
							role='alert'
							className='flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800'
						>
							<AlertCircle className='size-5 shrink-0 text-red-500' />
							<p className='flex-1'>{loadError}</p>
							<Button
								variant='outline'
								onClick={() => loadDrinkProducts()}
								className='h-10 bg-white'
							>
								Retry
							</Button>
						</div>
					)}

					{loading ? (
						<div className='flex h-64 items-center justify-center gap-3 text-gray-600'>
							<Loader2 className='size-6 animate-spin' />
							Loading drinks…
						</div>
					) : (
						<div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px]'>
							<ProductPicker
								products={drinkProducts}
								quantityById={quantityById}
								onAdd={addDrink}
								onQuantityChange={updateQuantity}
							/>

							<OrderCartPanel
								ref={cartRef}
								title='Drink order'
								submitLabel='Submit drink order'
								items={orderItems}
								requestedDate={requestedDate}
								minDate={getLocalToday()}
								notes={orderNotes}
								submitting={submitting}
								blockedReason={blockedReason}
								onRequestedDateChange={setRequestedDate}
								onNotesChange={setOrderNotes}
								onQuantityChange={updateQuantity}
								onClear={() => setOrderItems([])}
								onSubmit={submitDrinkOrder}
							/>
						</div>
					)}
				</div>

				<CartShortcutBar
					productCount={orderItems.length}
					totalUnits={totalUnits}
					onReview={() => cartRef.current?.scrollIntoView({ behavior: 'smooth' })}
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default NewDrinkOrderPage
