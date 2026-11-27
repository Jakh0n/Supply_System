'use client'

import { cn } from '@/lib/utils'
import React from 'react'

export interface FilterChipOption<T extends string> {
	value: T
	label: string
	count?: number
}

interface FilterChipsProps<T extends string> {
	options: FilterChipOption<T>[]
	value: T
	onChange: (value: T) => void
	label: string
	className?: string
}

/** One-tap filter row (40px chips) that scrolls sideways on narrow screens. */
export function FilterChips<T extends string>({
	options,
	value,
	onChange,
	label,
	className,
}: FilterChipsProps<T>): React.ReactElement {
	return (
		<div
			className={cn(
				'flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]',
				className
			)}
			aria-label={label}
		>
			{options.map(option => {
				const active = option.value === value
				return (
					<button
						key={option.value}
						type='button'
						aria-pressed={active}
						onClick={() => onChange(option.value)}
						className={cn(
							'flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
							active
								? 'border-blue-600 bg-blue-600 text-white'
								: 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
						)}
					>
						{option.label}
						{option.count !== undefined && (
							<span
								className={cn(
									'tabular-nums',
									active ? 'text-blue-100' : 'text-gray-400'
								)}
							>
								{option.count}
							</span>
						)}
					</button>
				)
			})}
		</div>
	)
}
