'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import HolidayDayNotice from '@/components/worker/HolidayDayNotice'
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
import { Link, useRouter } from '@/i18n/navigation'
import { ordersApi, productsApi } from '@/lib/api'
import { getLocalToday } from '@/lib/localDate'
import { Order, Product } from '@/types'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useParams } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

function getApiErrorMessage(err: unknown): string {
	const error = err as { response?: { data?: { message?: string } } }
	return error.response?.data?.message || 'Failed to update order'
}

const EditOrder: React.FC = () => {
	const { user } = useAuth()
	const params = useParams()
	const router = useRouter()
	const cartRef = useRef<HTMLElement>(null)

	const [originalOrder, setOriginalOrder] = useState<Order | null>(null)
	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState('')
	const [productsError, setProductsError] = useState('')

	const [products, setProducts] = useState<Product[]>([])
	const [requestedDate, setRequestedDate] = useState('')
	const [orderItems, setOrderItems] = useState<OrderItem[]>([])
	const [orderNotes, setOrderNotes] = useState('')
	const [submitting, setSubmitting] = useState(false)

	useEffect(() => {
		const fetchOrder = async () => {
			try {
				setLoading(true)
				const response = await ordersApi.getOrder(params.id as string)
				const order = response.order

				if (order.status !== 'pending') {
					setLoadError('Only pending orders can be edited.')
					return
				}
				if (order.worker._id !== user?.id) {
					setLoadError('You can only edit your own orders.')
					return
				}

				setOriginalOrder(order)
				setRequestedDate(order.requestedDate.split('T')[0])
				setOrderNotes(order.notes || '')
				// Skip items whose product was deleted.
				setOrderItems(
					order.items
						.filter(item => item.product !== null)
						.map(item => ({ product: item.product!, quantity: item.quantity }))
				)
			} catch (err) {
				setLoadError('Failed to load order details.')
				console.error('Order fetch error:', err)
			} finally {
				setLoading(false)
			}
		}

		if (params.id) fetchOrder()
	}, [params.id, user])

	useEffect(() => {
		const fetchProducts = async () => {
			try {
				const response = await productsApi.getProducts({ active: 'all' })
				// Products with suppliers belong to the purchase catalog only.
				setProducts(
					sortProductsAvailableFirst(
						(response.products || []).filter(
							product => !product.supplier || product.supplier.trim() === ''
						)
					)
				)
			} catch (err) {
				console.error('Error fetching products:', err)
				setProductsError('Failed to load products. You can still change quantities below.')
			}
		}
		fetchProducts()
	}, [])

	const quantityById = useMemo(() => {
		const map = new Map<string, number>()
		for (const item of orderItems) map.set(item.product._id, item.quantity)
		return map
	}, [orderItems])

	const addProductToOrder = (product: Product) => {
		if (!isProductAvailable(product)) return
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

	const updateItemQuantity = (productId: string, quantity: number) => {
		setOrderItems(prev =>
			quantity <= 0
				? prev.filter(item => item.product._id !== productId)
				: prev.map(item =>
						item.product._id === productId ? { ...item, quantity } : item
					)
		)
	}

	const hasChanges = useMemo(() => {
		if (!originalOrder) return false
		if (requestedDate !== originalOrder.requestedDate.split('T')[0]) return true
		if (orderNotes !== (originalOrder.notes || '')) return true
		if (orderItems.length !== originalOrder.items.length) return true
		return orderItems.some(formItem => {
			const originalItem = originalOrder.items.find(
				item => item.product?._id === formItem.product._id
			)
			return !originalItem || originalItem.quantity !== formItem.quantity
		})
	}, [originalOrder, requestedDate, orderNotes, orderItems])

	const blockedReason = !requestedDate
		? 'Choose a delivery date'
		: orderItems.length === 0
			? 'Add at least one product'
			: null

	const submitOrder = async () => {
		if (!originalOrder || blockedReason || !hasChanges) return
		try {
			setSubmitting(true)
			await ordersApi.updateOrder(originalOrder._id, {
				requestedDate,
				items: orderItems.map(item => ({
					product: item.product._id,
					quantity: item.quantity,
				})),
				notes: orderNotes || undefined,
			})
			toast.success('Order updated')
			router.push('/worker/orders')
		} catch (err: unknown) {
			toast.error(getApiErrorMessage(err))
		} finally {
			setSubmitting(false)
		}
	}

	const totalUnits = orderItems.reduce((sum, item) => sum + item.quantity, 0)

	if (loading) {
		return (
			<ProtectedRoute requiredRole='worker'>
				<DashboardLayout>
					<div className='flex h-64 items-center justify-center gap-3 text-gray-600'>
						<Loader2 className='size-6 animate-spin' />
						Loading order…
					</div>
				</DashboardLayout>
			</ProtectedRoute>
		)
	}

	if (loadError || !originalOrder) {
		return (
			<ProtectedRoute requiredRole='worker'>
				<DashboardLayout>
					<div className='flex h-64 flex-col items-center justify-center text-center'>
						<AlertCircle className='mb-3 size-10 text-red-400' />
						<p className='mb-4 text-red-700'>
							{loadError || 'This order could not be found.'}
						</p>
						<Button asChild variant='outline' className='h-11'>
							<Link href='/worker/orders'>
								<ArrowLeft className='size-4' />
								Back to my orders
							</Link>
						</Button>
					</div>
				</DashboardLayout>
			</ProtectedRoute>
		)
	}

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4 pb-24 lg:pb-0'>
					<div className='flex items-center gap-3'>
						<Button
							asChild
							variant='outline'
							className='size-11 shrink-0 p-0'
							aria-label='Back to my orders'
						>
							<Link href='/worker/orders'>
								<ArrowLeft className='size-5' />
							</Link>
						</Button>
						<div className='min-w-0 flex-1'>
							<h1 className='truncate text-2xl font-bold text-gray-900'>
								Edit order {originalOrder.orderNumber}
							</h1>
							<p className='text-sm text-gray-500'>
								{hasChanges ? 'Unsaved changes' : 'No changes yet'}
							</p>
						</div>
						{hasChanges && (
							<Button
								variant='outline'
								onClick={() => router.push('/worker/orders')}
								className='h-11 shrink-0 px-4'
							>
								Discard
							</Button>
						)}
					</div>

					{productsError && (
						<div
							role='alert'
							className='flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800'
						>
							<AlertCircle className='size-5 shrink-0 text-red-500' />
							{productsError}
						</div>
					)}

					{requestedDate && <HolidayDayNotice requestedDate={requestedDate} />}

					<div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px]'>
						<ProductPicker
							products={products}
							quantityById={quantityById}
							onAdd={addProductToOrder}
							onQuantityChange={updateItemQuantity}
						/>

						<OrderCartPanel
							ref={cartRef}
							title='Order items'
							submitLabel='Save changes'
							items={orderItems}
							requestedDate={requestedDate}
							minDate={getLocalToday()}
							notes={orderNotes}
							submitting={submitting}
							blockedReason={blockedReason}
							submitDisabled={!hasChanges}
							hint={hasChanges ? null : 'No changes to save'}
							onRequestedDateChange={setRequestedDate}
							onNotesChange={setOrderNotes}
							onQuantityChange={updateItemQuantity}
							onClear={() => setOrderItems([])}
							onSubmit={submitOrder}
						/>
					</div>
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

export default EditOrder
