'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DeleteOrderDialog } from '@/components/worker/DeleteOrderDialog'
import { FilterChips } from '@/components/worker/FilterChips'
import OrderDetailsModal from '@/components/worker/OrderDetailsModal'
import Pagination from '@/components/worker/Pagination'
import { WorkerOrderRow } from '@/components/worker/WorkerOrderRow'
import { useAuth } from '@/contexts/AuthContext'
import { useDeleteOrder, useOrdersList } from '@/hooks/queries'
import { Link, useRouter } from '@/i18n/navigation'
import { queryKeys } from '@/lib/queryKeys'
import { Order, OrderStatus } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Loader2, Plus, ShoppingCart, X } from 'lucide-react'
import React, { useMemo, useState } from 'react'

const ORDERS_PER_PAGE = 20

type StatusFilter = OrderStatus | 'all'

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
	{ value: 'all', label: 'All' },
	{ value: 'pending', label: 'Pending' },
	{ value: 'approved', label: 'Approved' },
	{ value: 'completed', label: 'Completed' },
	{ value: 'rejected', label: 'Rejected' },
]

const MyOrders: React.FC = () => {
	const { user } = useAuth()
	const router = useRouter()
	const queryClient = useQueryClient()

	const [selectedDate, setSelectedDate] = useState('')
	const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
	const [currentPage, setCurrentPage] = useState(1)
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
	const [orderToDelete, setOrderToDelete] = useState<Order | null>(null)

	const filters = useMemo(
		() => ({
			date: selectedDate || undefined,
			status: statusFilter !== 'all' ? statusFilter : undefined,
			page: currentPage,
			limit: ORDERS_PER_PAGE,
		}),
		[selectedDate, statusFilter, currentPage]
	)

	const { data, isLoading, isFetching, isError, refetch } = useOrdersList(filters)
	const deleteOrder = useDeleteOrder()

	const orders = data?.orders ?? []
	const totalOrders = data?.pagination.total ?? 0
	const totalPages = data?.pagination.pages ?? 1
	const hasActiveFilters = Boolean(selectedDate) || statusFilter !== 'all'

	const clearFilters = () => {
		setSelectedDate('')
		setStatusFilter('all')
		setCurrentPage(1)
	}

	const editOrder = (order: Order) => router.push(`/worker/orders/${order._id}/edit`)

	const confirmDelete = () => {
		if (!orderToDelete) return
		deleteOrder.mutate(orderToDelete._id, {
			onSuccess: () => {
				setOrderToDelete(null)
				setSelectedOrder(null)
			},
		})
	}

	// Keep the open dialog and cached lists in sync after a receipt check.
	const handleOrderUpdated = (updated: Order) => {
		setSelectedOrder(updated)
		queryClient.invalidateQueries({ queryKey: queryKeys.orders.all })
	}

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4'>
					<div className='flex items-center justify-between gap-3'>
						<div className='min-w-0'>
							<h1 className='text-2xl font-bold text-gray-900'>My orders</h1>
							<p className='truncate text-sm text-gray-500'>
								Supply requests you placed
								{user?.branch && ` for ${user.branch}`}
							</p>
						</div>
						<Button
							asChild
							className='h-11 shrink-0 bg-blue-600 px-4 text-white hover:bg-blue-700'
						>
							<Link href='/worker/new-order'>
								<Plus className='size-5' />
								New order
							</Link>
						</Button>
					</div>

					<div className='flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm md:flex-row md:items-center'>
						<FilterChips
							label='Filter by status'
							options={STATUS_OPTIONS}
							value={statusFilter}
							onChange={value => {
								setStatusFilter(value)
								setCurrentPage(1)
							}}
							className='min-w-0 flex-1'
						/>
						<div className='flex items-center gap-2'>
							<Input
								type='date'
								value={selectedDate}
								onChange={e => {
									setSelectedDate(e.target.value)
									setCurrentPage(1)
								}}
								className='h-11 flex-1 text-base md:w-44 md:flex-none'
								aria-label='Filter by delivery date'
							/>
							{hasActiveFilters && (
								<Button
									variant='ghost'
									onClick={clearFilters}
									className='h-11 shrink-0 px-3 text-gray-600'
								>
									<X className='size-4' />
									Clear
								</Button>
							)}
						</div>
					</div>

					<section
						className='rounded-xl border border-gray-200 bg-white pb-4 shadow-sm'
						aria-label='Orders'
					>
						<div className='flex items-center justify-between border-b border-gray-200 px-4 py-3'>
							<h2 className='font-semibold text-gray-900'>
								{totalOrders} {totalOrders === 1 ? 'order' : 'orders'}
							</h2>
							{isFetching && !isLoading && (
								<Loader2 className='size-5 animate-spin text-gray-400' />
							)}
						</div>

						{isLoading ? (
							<div className='flex h-48 items-center justify-center gap-3 text-gray-600'>
								<Loader2 className='size-6 animate-spin' />
								Loading your orders…
							</div>
						) : isError ? (
							<div className='flex flex-col items-center px-4 py-12 text-center'>
								<AlertCircle className='mb-3 size-10 text-red-400' />
								<p className='font-medium text-gray-900'>Couldn&apos;t load your orders</p>
								<p className='mt-1 text-sm text-gray-500'>
									Check the connection and try again.
								</p>
								<Button variant='outline' onClick={() => refetch()} className='mt-4 h-11'>
									Retry
								</Button>
							</div>
						) : orders.length === 0 ? (
							<div className='flex flex-col items-center px-4 py-12 text-center'>
								<ShoppingCart className='mb-3 size-10 text-gray-300' />
								<p className='font-medium text-gray-900'>No orders found</p>
								<p className='mt-1 text-sm text-gray-500'>
									{hasActiveFilters
										? 'No orders match these filters.'
										: "You haven't placed any orders yet."}
								</p>
								{hasActiveFilters ? (
									<Button variant='outline' onClick={clearFilters} className='mt-4 h-11'>
										Show all orders
									</Button>
								) : (
									<Button
										asChild
										className='mt-4 h-11 bg-blue-600 text-white hover:bg-blue-700'
									>
										<Link href='/worker/new-order'>Place your first order</Link>
									</Button>
								)}
							</div>
						) : (
							<ul className='divide-y divide-gray-100'>
								{orders.map(order => (
									<WorkerOrderRow
										key={order._id}
										order={order}
										onView={setSelectedOrder}
										onEdit={editOrder}
										onDelete={setOrderToDelete}
									/>
								))}
							</ul>
						)}

						<Pagination
							currentPage={currentPage}
							totalPages={totalPages}
							totalItems={totalOrders}
							onPageChange={setCurrentPage}
							loading={isFetching}
							itemName='orders'
						/>
					</section>
				</div>

				<OrderDetailsModal
					order={selectedOrder}
					isOpen={selectedOrder !== null}
					onClose={() => setSelectedOrder(null)}
					onEdit={editOrder}
					onDelete={setOrderToDelete}
					onOrderUpdated={handleOrderUpdated}
				/>

				<DeleteOrderDialog
					orderNumber={orderToDelete?.orderNumber ?? null}
					deleting={deleteOrder.isPending}
					onConfirm={confirmDelete}
					onCancel={() => setOrderToDelete(null)}
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default MyOrders
