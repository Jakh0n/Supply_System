'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import HolidayDayNotice from '@/components/worker/HolidayDayNotice'
import OrderDetailsModal from '@/components/worker/OrderDetailsModal'
import QuickActions from '@/components/worker/QuickActions'
import RecentOrdersList from '@/components/worker/RecentOrdersList'
import { useAuth } from '@/contexts/AuthContext'
import { useOrdersList } from '@/hooks/queries'
import { useRouter } from '@/i18n/navigation'
import { getLocalToday } from '@/lib/localDate'
import { getDateFilterParams, WorkerDateFilter } from '@/lib/orderDateFilters'
import { queryKeys } from '@/lib/queryKeys'
import { getWorkerBranch } from '@/lib/workerBranch'
import { Order } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import React, { useMemo, useState } from 'react'

const ORDERS_PER_PAGE = 7

function getGreeting(): string {
	const hour = new Date().getHours()
	if (hour < 12) return 'Good morning'
	if (hour < 18) return 'Good afternoon'
	return 'Good evening'
}

const WorkerDashboard: React.FC = () => {
	const { user } = useAuth()
	const router = useRouter()
	const queryClient = useQueryClient()
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
	const [currentPage, setCurrentPage] = useState(1)
	const [dateFilter, setDateFilter] = useState<WorkerDateFilter>('all')

	const orderFilters = useMemo(
		() => ({
			page: currentPage,
			limit: ORDERS_PER_PAGE,
			...getDateFilterParams(dateFilter),
		}),
		[currentPage, dateFilter]
	)

	const { data, isLoading, isFetching, isError, refetch } = useOrdersList(orderFilters)

	const handleDateFilterChange = (filter: WorkerDateFilter) => {
		setDateFilter(filter)
		setCurrentPage(1)
	}

	// Keep the open dialog and cached lists in sync after a receipt check.
	const handleOrderUpdated = (updated: Order) => {
		setSelectedOrder(updated)
		queryClient.invalidateQueries({ queryKey: queryKeys.orders.all })
	}

	const branch = getWorkerBranch(user)

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				<div className='space-y-4 sm:space-y-6'>
					<div>
						<h1 className='text-2xl font-bold text-gray-900'>
							{getGreeting()}, {user?.username}
						</h1>
						{branch && <p className='text-sm text-gray-500'>{branch}</p>}
					</div>

					<QuickActions />

					<HolidayDayNotice requestedDate={getLocalToday()} />

					<RecentOrdersList
						orders={data?.orders ?? []}
						totalOrders={data?.pagination.total ?? 0}
						currentPage={currentPage}
						totalPages={data?.pagination.pages ?? 1}
						loading={isFetching}
						initialLoading={isLoading}
						error={isError}
						dateFilter={dateFilter}
						onViewOrder={setSelectedOrder}
						onPageChange={setCurrentPage}
						onDateFilterChange={handleDateFilterChange}
						onRetry={() => refetch()}
					/>
				</div>

				<OrderDetailsModal
					order={selectedOrder}
					isOpen={selectedOrder !== null}
					onClose={() => setSelectedOrder(null)}
					onEdit={order => router.push(`/worker/orders/${order._id}/edit`)}
					onOrderUpdated={handleOrderUpdated}
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default WorkerDashboard
