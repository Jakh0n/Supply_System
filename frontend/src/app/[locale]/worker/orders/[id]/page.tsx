'use client'

import DashboardLayout from '@/components/shared/DashboardLayout'
import ProtectedRoute from '@/components/shared/ProtectedRoute'
import { Button } from '@/components/ui/button'
import { DeleteOrderDialog } from '@/components/worker/DeleteOrderDialog'
import { OrderDetailsBody } from '@/components/worker/OrderDetailsModal'
import { OrderStatusBadge } from '@/components/worker/OrderStatusBadge'
import { useDeleteOrder, useOrderDetail } from '@/hooks/queries'
import { Link, useRouter } from '@/i18n/navigation'
import { queryKeys } from '@/lib/queryKeys'
import { Order } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, Loader2, Pencil, Trash2 } from 'lucide-react'
import { useParams } from 'next/navigation'
import React, { useState } from 'react'

const OrderDetailPage: React.FC = () => {
	const params = useParams()
	const router = useRouter()
	const queryClient = useQueryClient()
	const orderId = (params.id as string) ?? null

	const { data, isLoading, isError } = useOrderDetail(orderId)
	const deleteOrder = useDeleteOrder()
	const [confirmingDelete, setConfirmingDelete] = useState(false)

	const order = data?.order ?? null

	const handleOrderUpdated = (updated: Order) => {
		queryClient.setQueryData(queryKeys.orders.detail(updated._id), { order: updated })
		queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() })
	}

	const backButton = (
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
	)

	return (
		<ProtectedRoute requiredRole='worker'>
			<DashboardLayout>
				{isLoading ? (
					<div className='flex h-64 items-center justify-center gap-3 text-gray-600'>
						<Loader2 className='size-6 animate-spin' />
						Loading order…
					</div>
				) : isError || !order ? (
					<div className='flex h-64 flex-col items-center justify-center text-center'>
						<AlertCircle className='mb-3 size-10 text-red-400' />
						<p className='mb-4 text-red-700'>Failed to load order details.</p>
						<Button asChild variant='outline' className='h-11'>
							<Link href='/worker/orders'>
								<ArrowLeft className='size-4' />
								Back to my orders
							</Link>
						</Button>
					</div>
				) : (
					<div className='mx-auto max-w-3xl space-y-4'>
						<div className='flex items-center gap-3'>
							{backButton}
							<div className='min-w-0 flex-1'>
								<h1 className='truncate font-mono text-2xl font-bold text-gray-900'>
									Order {order.orderNumber}
								</h1>
								<OrderStatusBadge order={order} className='mt-1' />
							</div>
						</div>

						<div className='space-y-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6'>
							<OrderDetailsBody order={order} onOrderUpdated={handleOrderUpdated} />
						</div>

						{order.status === 'pending' && (
							<div className='flex items-center gap-2'>
								<Button
									variant='outline'
									onClick={() => setConfirmingDelete(true)}
									className='h-11 px-4 text-red-600 hover:bg-red-50 hover:text-red-700'
								>
									<Trash2 className='size-4' />
									Delete
								</Button>
								<Button
									onClick={() => router.push(`/worker/orders/${order._id}/edit`)}
									className='ml-auto h-11 bg-blue-600 px-5 text-white hover:bg-blue-700'
								>
									<Pencil className='size-4' />
									Edit order
								</Button>
							</div>
						)}
					</div>
				)}

				<DeleteOrderDialog
					orderNumber={confirmingDelete && order ? order.orderNumber : null}
					deleting={deleteOrder.isPending}
					onConfirm={() =>
						order &&
						deleteOrder.mutate(order._id, {
							onSuccess: () => router.push('/worker/orders'),
						})
					}
					onCancel={() => setConfirmingDelete(false)}
				/>
			</DashboardLayout>
		</ProtectedRoute>
	)
}

export default OrderDetailPage
