'use client'

import { cn } from '@/lib/utils'
import { Minus, Plus, Trash2 } from 'lucide-react'
import React, { useEffect, useState } from 'react'

const MAX_QUANTITY = 999

interface QuantityStepperProps {
	value: number
	/** Called with the new quantity. A value below `min` is never emitted. */
	onChange: (quantity: number) => void
	/** Smallest allowed value. Reaching 0 lets the parent remove the item. */
	min?: number
	label: string
	className?: string
}

/**
 * Touch-sized quantity control for POS screens: 44px buttons and a
 * directly editable number, so large quantities don't need dozens of taps.
 */
export function QuantityStepper({
	value,
	onChange,
	min = 0,
	label,
	className,
}: QuantityStepperProps): React.ReactElement {
	const [draft, setDraft] = useState(String(value))
	// With min 0, the next decrement removes the item, so say so visually.
	const willRemove = min === 0 && value === 1

	useEffect(() => {
		setDraft(String(value))
	}, [value])

	const commit = (raw: string) => {
		const parsed = Number.parseInt(raw, 10)
		if (Number.isNaN(parsed)) {
			setDraft(String(value))
			return
		}
		const next = Math.min(MAX_QUANTITY, Math.max(min, parsed))
		setDraft(String(next))
		if (next !== value) onChange(next)
	}

	const buttonClass =
		'flex size-11 shrink-0 items-center justify-center text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500'

	return (
		<div
			className={cn(
				'inline-flex h-11 items-stretch overflow-hidden rounded-lg border border-gray-300 bg-white',
				className
			)}
			role='group'
			aria-label={label}
		>
			<button
				type='button'
				className={buttonClass}
				onClick={() => onChange(Math.max(min, value - 1))}
				disabled={value <= min}
				aria-label={willRemove ? `Remove ${label}` : `Decrease ${label}`}
			>
				{willRemove ? (
					<Trash2 className='size-5 text-red-600' />
				) : (
					<Minus className='size-5' />
				)}
			</button>
			<input
				type='text'
				inputMode='numeric'
				pattern='[0-9]*'
				value={draft}
				onChange={e => setDraft(e.target.value.replace(/\D/g, ''))}
				onFocus={e => e.target.select()}
				onBlur={e => commit(e.target.value)}
				onKeyDown={e => {
					if (e.key === 'Enter') e.currentTarget.blur()
				}}
				className='w-12 border-x border-gray-300 text-center text-base font-semibold tabular-nums text-gray-900 focus:bg-blue-50 focus:outline-none'
				aria-label={`${label} quantity`}
			/>
			<button
				type='button'
				className={buttonClass}
				onClick={() => onChange(Math.min(MAX_QUANTITY, value + 1))}
				disabled={value >= MAX_QUANTITY}
				aria-label={`Increase ${label}`}
			>
				<Plus className='size-5' />
			</button>
		</div>
	)
}
