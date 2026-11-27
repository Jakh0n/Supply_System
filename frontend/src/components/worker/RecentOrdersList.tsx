import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import {
	WORKER_DATE_FILTER_OPTIONS,
	WorkerDateFilter,
} from '@/lib/orderDateFilters'
import { Order } from '@/types'
import { AlertCircle, Loader2, ShoppingCart } from 'lucide-react'
import React from 'react'
import { FilterChips } from './FilterChips'
import Pagination from './Pagination'
import { WorkerOrderRow } from './WorkerOrderRow'

interface RecentOrdersListProps {
	orders: Order[]
	totalOrders: number
	currentPage: number
	totalPages: number
	loading: boolean
	initialLoading: boolean
	error: boolean
	dateFilter: WorkerDateFilter
	onViewOrder: (order: Order) => void
	onPageChange: (page: number) => void
	onDateFilterChange: (dateFilter: WorkerDateFilter) => void
	onRetry: () => void
}

const RecentOrdersList: React.FC<RecentOrdersListProps> = ({
	orders,
	totalOrders,
	currentPage,
	totalPages,
	loading,
	initialLoading,
	error,
	dateFilter,
	onViewOrder,
	onPageChange,
	onDateFilterChange,
	onRetry,
}) => {
	const renderContent = () => {
		if (initialLoading) {
			return (
				<div className='flex h-40 items-center justify-center gap-3 text-gray-600'>
					<Loader2 className='size-6 animate-spin' />
					Loading orders…
				</div>
			)
		}
		if (error) {
			return (
				<div className='flex flex-col items-center px-4 py-10 text-center'>
					<AlertCircle className='mb-3 size-10 text-red-400' />
					<p className='font-medium text-gray-900'>Couldn&apos;t load recent orders</p>
					<Button variant='outline' onClick={onRetry} className='mt-4 h-11'>
						Retry
					</Button>
				</div>
			)
		}
		if (orders.length === 0) {
			return (
				<div className='flex flex-col items-center px-4 py-10 text-center'>
					<ShoppingCart className='mb-3 size-10 text-gray-300' />
					<p className='font-medium text-gray-900'>
						{dateFilter === 'all' ? 'No orders yet' : 'No orders for this period'}
					</p>
					{dateFilter === 'all' ? (
						<Button
							asChild
							className='mt-4 h-11 bg-blue-600 text-white hover:bg-blue-700'
						>
							<Link href='/worker/new-order'>Place your first order</Link>
						</Button>
					) : (
						<Button
							variant='outline'
							onClick={() => onDateFilterChange('all')}
							className='mt-4 h-11'
						>
							Show all orders
						</Button>
					)}
				</div>
			)
		}
		return (
			<ul className='divide-y divide-gray-100'>
				{orders.map(order => (
					<WorkerOrderRow key={order._id} order={order} onView={onViewOrder} />
				))}
			</ul>
		)
	}

	return (
		<section
			className='rounded-xl border border-gray-200 bg-white pb-4 shadow-sm'
			aria-label='Recent orders'
		>
			<div className='flex flex-col gap-3 border-b border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4'>
				<div className='flex items-center gap-2'>
					<h2 className='text-lg font-semibold text-gray-900'>Recent orders</h2>
					{loading && !initialLoading && (
						<Loader2 className='size-4 animate-spin text-gray-400' />
					)}
				</div>
				<FilterChips
					label='Filter by delivery date'
					options={WORKER_DATE_FILTER_OPTIONS}
					value={dateFilter}
					onChange={onDateFilterChange}
				/>
			</div>

			{renderContent()}

			<Pagination
				currentPage={currentPage}
				totalPages={totalPages}
				totalItems={totalOrders}
				onPageChange={onPageChange}
				loading={loading}
				itemName='orders'
			/>

			{orders.length > 0 && (
				<div className='px-4 pt-4'>
					<Button asChild variant='outline' className='h-11 w-full sm:w-auto'>
						<Link href='/worker/orders'>All my orders</Link>
					</Button>
				</div>
			)}
		</section>
	)
}

export default RecentOrdersList
