'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import { FilterChips } from '@/components/worker/FilterChips'
import OrderDetailsModal from '@/components/worker/OrderDetailsModal'
import Pagination from '@/components/worker/Pagination'
import { WorkerOrderRow } from '@/components/worker/WorkerOrderRow'
import { useOrdersList } from '@/hooks/queries'
import { usersApi } from '@/lib/api'
import {
	getDateFilterParams,
	WORKER_DATE_FILTER_OPTIONS,
	WorkerDateFilter,
} from '@/lib/orderDateFilters'
import { Order, OrderStatus } from '@/types'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, Loader2, RefreshCw, ShoppingCart, X } from 'lucide-react'
import React, { useMemo, useState } from 'react'

const ORDERS_PER_PAGE = 15

type StatusFilter = OrderStatus | 'all'

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
	{ value: 'all', label: 'Any status' },
	{ value: 'pending', label: 'Pending' },
	{ value: 'approved', label: 'Approved' },
	{ value: 'completed', label: 'Completed' },
	{ value: 'rejected', label: 'Rejected' },
]

const WorkerAllOrders: React.FC = () => {
	const [dateFilter, setDateFilter] = useState<WorkerDateFilter>('all')
	const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
	const [branchFilter, setBranchFilter] = useState('all')
	const [currentPage, setCurrentPage] = useState(1)
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

	const { data: branches = [] } = useQuery({
		queryKey: ['users', 'meta', 'branches'],
		queryFn: () => usersApi.getBranches(),
		select: data => data.branches,
	})

	const filters = useMemo(
		() => ({
			...getDateFilterParams(dateFilter),
			branch: branchFilter !== 'all' ? branchFilter : undefined,
			status: statusFilter !== 'all' ? statusFilter : undefined,
			page: currentPage,
			limit: ORDERS_PER_PAGE,
			viewAll: 'true', // lets workers see every branch's orders (read-only)
		}),
		[dateFilter, branchFilter, statusFilter, currentPage]
	)

	const { data, isLoading, isFetching, isError, refetch } = useOrdersList(filters)

	const orders = data?.orders ?? []
	const totalOrders = data?.pagination.total ?? 0
	const totalPages = data?.pagination.pages ?? 1
	const hasActiveFilters =
		dateFilter !== 'all' || statusFilter !== 'all' || branchFilter !== 'all'

	const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
		setter(value)
		setCurrentPage(1)
	}

	const clearFilters = () => {
		setDateFilter('all')
		setStatusFilter('all')
		setBranchFilter('all')
		setCurrentPage(1)
	}

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4'>
					<div className='flex items-center justify-between gap-3'>
						<div className='min-w-0'>
							<h1 className='text-2xl font-bold text-gray-900'>Team orders</h1>
							<p className='truncate text-sm text-gray-500'>
								Every branch&apos;s orders, view only
							</p>
						</div>
						<Button
							onClick={() => refetch()}
							variant='outline'
							className='h-11 shrink-0 px-4'
							disabled={isFetching}
						>
							<RefreshCw className={isFetching ? 'size-4 animate-spin' : 'size-4'} />
							Refresh
						</Button>
					</div>

					<div className='space-y-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm'>
						<div className='flex flex-col gap-3 md:flex-row md:items-center'>
							<FilterChips
								label='Filter by delivery date'
								options={WORKER_DATE_FILTER_OPTIONS}
								value={dateFilter}
								onChange={resetPage(setDateFilter)}
								className='min-w-0 flex-1'
							/>
							<div className='flex items-center gap-2'>
								<Select value={branchFilter} onValueChange={resetPage(setBranchFilter)}>
									<SelectTrigger
										className='!h-11 flex-1 text-base md:w-52 md:flex-none'
										aria-label='Filter by branch'
									>
										<SelectValue placeholder='All branches' />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value='all' className='min-h-11'>
											All branches
										</SelectItem>
										{branches.map(branch => (
											<SelectItem key={branch} value={branch} className='min-h-11'>
												{branch}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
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
						<FilterChips
							label='Filter by status'
							options={STATUS_OPTIONS}
							value={statusFilter}
							onChange={resetPage(setStatusFilter)}
						/>
					</div>

					<section
						className='rounded-xl border border-gray-200 bg-white pb-4 shadow-sm'
						aria-label='Team orders'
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
								Loading team orders…
							</div>
						) : isError ? (
							<div className='flex flex-col items-center px-4 py-12 text-center'>
								<AlertCircle className='mb-3 size-10 text-red-400' />
								<p className='font-medium text-gray-900'>Couldn&apos;t load team orders</p>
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
										: 'No team orders yet.'}
								</p>
								{hasActiveFilters && (
									<Button variant='outline' onClick={clearFilters} className='mt-4 h-11'>
										Show all orders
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
										showWorker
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
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default WorkerAllOrders
