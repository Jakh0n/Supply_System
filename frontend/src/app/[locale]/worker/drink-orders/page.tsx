'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import { DeleteOrderDialog } from '@/components/worker/DeleteOrderDialog'
import { FilterChips } from '@/components/worker/FilterChips'
import OrderDetailsModal, {
	SubmitReceipt,
} from '@/components/worker/OrderDetailsModal'
import Pagination from '@/components/worker/Pagination'
import { WorkerOrderRow } from '@/components/worker/WorkerOrderRow'
import { useDeleteDrinkOrder, useDrinkOrdersList } from '@/hooks/queries'
import { Link } from '@/i18n/navigation'
import { drinkOrdersApi } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { DrinkOrder, OrderStatus } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CupSoda, Loader2, Plus } from 'lucide-react'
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

const submitDrinkReceipt: SubmitReceipt = async (orderId, input) => {
	const response = await drinkOrdersApi.submitReceipt(orderId, input)
	return { message: response.message, order: response.drinkOrder }
}

const DrinkOrdersPage: React.FC = () => {
	const queryClient = useQueryClient()
	const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
	const [currentPage, setCurrentPage] = useState(1)
	const [selectedOrder, setSelectedOrder] = useState<DrinkOrder | null>(null)
	const [orderToDelete, setOrderToDelete] = useState<DrinkOrder | null>(null)

	const filters = useMemo(
		() => ({
			status: statusFilter !== 'all' ? statusFilter : undefined,
			page: currentPage,
			limit: ORDERS_PER_PAGE,
		}),
		[statusFilter, currentPage]
	)

	const { data, isLoading, isFetching, isError, refetch } = useDrinkOrdersList(filters)
	const deleteDrinkOrder = useDeleteDrinkOrder()

	const drinkOrders = data?.drinkOrders ?? []
	const totalOrders = data?.pagination?.total ?? drinkOrders.length
	const totalPages = data?.pagination?.pages ?? 1

	const confirmDelete = () => {
		if (!orderToDelete) return
		deleteDrinkOrder.mutate(orderToDelete._id, {
			onSuccess: () => {
				setOrderToDelete(null)
				setSelectedOrder(null)
			},
		})
	}

	const handleOrderUpdated = (updated: DrinkOrder) => {
		setSelectedOrder(updated)
		queryClient.invalidateQueries({ queryKey: queryKeys.drinkOrders.all })
	}

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4'>
					<div className='flex items-center justify-between gap-3'>
						<div className='min-w-0'>
							<h1 className='text-2xl font-bold text-gray-900'>My drink orders</h1>
							<p className='truncate text-sm text-gray-500'>
								Kept separate from supply orders
							</p>
						</div>
						<Button
							asChild
							className='h-11 shrink-0 bg-blue-600 px-4 text-white hover:bg-blue-700'
						>
							<Link href='/worker/new-drink-order'>
								<Plus className='size-5' />
								New drink order
							</Link>
						</Button>
					</div>

					<div className='rounded-xl border border-gray-200 bg-white p-3 shadow-sm'>
						<FilterChips
							label='Filter by status'
							options={STATUS_OPTIONS}
							value={statusFilter}
							onChange={value => {
								setStatusFilter(value)
								setCurrentPage(1)
							}}
						/>
					</div>

					<section
						className='rounded-xl border border-gray-200 bg-white pb-4 shadow-sm'
						aria-label='Drink orders'
					>
						<div className='flex items-center justify-between border-b border-gray-200 px-4 py-3'>
							<h2 className='font-semibold text-gray-900'>
								{totalOrders} {totalOrders === 1 ? 'drink order' : 'drink orders'}
							</h2>
							{isFetching && !isLoading && (
								<Loader2 className='size-5 animate-spin text-gray-400' />
							)}
						</div>

						{isLoading ? (
							<div className='flex h-48 items-center justify-center gap-3 text-gray-600'>
								<Loader2 className='size-6 animate-spin' />
								Loading drink orders…
							</div>
						) : isError ? (
							<div className='flex flex-col items-center px-4 py-12 text-center'>
								<AlertCircle className='mb-3 size-10 text-red-400' />
								<p className='font-medium text-gray-900'>
									Couldn&apos;t load drink orders
								</p>
								<Button variant='outline' onClick={() => refetch()} className='mt-4 h-11'>
									Retry
								</Button>
							</div>
						) : drinkOrders.length === 0 ? (
							<div className='flex flex-col items-center px-4 py-12 text-center'>
								<CupSoda className='mb-3 size-10 text-gray-300' />
								<p className='font-medium text-gray-900'>
									{statusFilter === 'all'
										? 'No drink orders yet'
										: 'No drink orders with this status'}
								</p>
								{statusFilter === 'all' ? (
									<Button
										asChild
										className='mt-4 h-11 bg-blue-600 text-white hover:bg-blue-700'
									>
										<Link href='/worker/new-drink-order'>Place a drink order</Link>
									</Button>
								) : (
									<Button
										variant='outline'
										onClick={() => setStatusFilter('all')}
										className='mt-4 h-11'
									>
										Show all drink orders
									</Button>
								)}
							</div>
						) : (
							<ul className='divide-y divide-gray-100'>
								{drinkOrders.map(order => (
									<WorkerOrderRow
										key={order._id}
										order={order}
										onView={o => setSelectedOrder(o as DrinkOrder)}
										onDelete={o => setOrderToDelete(o as DrinkOrder)}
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
							itemName='drink orders'
						/>
					</section>
				</div>

				<OrderDetailsModal
					title='Drink order'
					order={selectedOrder}
					isOpen={selectedOrder !== null}
					onClose={() => setSelectedOrder(null)}
					onDelete={o => setOrderToDelete(o as DrinkOrder)}
					onOrderUpdated={o => handleOrderUpdated(o as DrinkOrder)}
					submitReceipt={submitDrinkReceipt}
				/>

				<DeleteOrderDialog
					orderNumber={orderToDelete?.orderNumber ?? null}
					deleting={deleteDrinkOrder.isPending}
					onConfirm={confirmDelete}
					onCancel={() => setOrderToDelete(null)}
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default DrinkOrdersPage
