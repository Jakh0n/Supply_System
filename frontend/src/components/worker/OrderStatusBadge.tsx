'use client'

import { cn } from '@/lib/utils'
import { Order } from '@/types'
import { useTranslations } from 'next-intl'
import React from 'react'
import { getStatusDisplay } from './utils'

interface OrderStatusBadgeProps {
	order: Pick<Order, 'status' | 'receiptStatus'>
	className?: string
}

/**
 * Order status pill plus the "needs check" flag for completed orders whose
 * delivery hasn't been confirmed by the branch yet.
 */
export function OrderStatusBadge({
	order,
	className,
}: OrderStatusBadgeProps): React.ReactElement {
	const t = useTranslations('worker.receipt')
	const status = getStatusDisplay(order.status)
	const needsCheck =
		order.status === 'completed' && (order.receiptStatus ?? 'pending') === 'pending'

	return (
		<span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
			<span
				className={cn(
					'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
					status.color
				)}
			>
				{status.icon}
				{status.label}
			</span>
			{needsCheck && (
				<span className='inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800'>
					{t('needsCheck')}
				</span>
			)}
		</span>
	)
}
