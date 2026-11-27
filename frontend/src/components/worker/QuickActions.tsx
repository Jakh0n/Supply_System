import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { CupSoda, LucideIcon, Plus, ShoppingCart, Users } from 'lucide-react'
import React from 'react'

interface QuickActionItem {
	href: string
	title: string
	description: string
	icon: LucideIcon
	primary?: boolean
}

const QUICK_ACTIONS: QuickActionItem[] = [
	{
		href: '/worker/new-order',
		title: 'New order',
		description: 'Request supplies for your branch',
		icon: Plus,
		primary: true,
	},
	{
		href: '/worker/new-drink-order',
		title: 'New drink order',
		description: 'Drinks only, sent separately',
		icon: CupSoda,
	},
	{
		href: '/worker/orders',
		title: 'My orders',
		description: 'Status, edits and receipt checks',
		icon: ShoppingCart,
	},
	{
		href: '/worker/all-orders',
		title: 'Team orders',
		description: 'What other branches ordered',
		icon: Users,
	},
]

/**
 * Large tap targets for the worker's main tasks. "New order" is the one
 * primary action; the rest share a quieter style.
 */
const QuickActions: React.FC = () => {
	return (
		<nav
			className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
			aria-label='Quick actions'
		>
			{QUICK_ACTIONS.map(({ href, title, description, icon: Icon, primary }) => (
				<Link
					key={href}
					href={href}
					className={cn(
						'flex min-h-[88px] items-center gap-3 rounded-xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2',
						primary
							? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800'
							: 'border-gray-200 bg-white text-gray-900 shadow-sm hover:bg-gray-50 active:bg-gray-100'
					)}
				>
					<span
						className={cn(
							'flex size-11 shrink-0 items-center justify-center rounded-lg',
							primary ? 'bg-white/15' : 'bg-gray-100 text-gray-700'
						)}
					>
						<Icon className='size-6' />
					</span>
					<span className='min-w-0'>
						<span className='block text-base font-semibold leading-snug'>{title}</span>
						<span
							className={cn(
								'mt-0.5 block text-sm leading-snug',
								primary ? 'text-blue-100' : 'text-gray-500'
							)}
						>
							{description}
						</span>
					</span>
				</Link>
			))}
		</nav>
	)
}

export default QuickActions
