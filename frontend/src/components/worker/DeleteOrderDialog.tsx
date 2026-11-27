'use client'

import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import React from 'react'

interface DeleteOrderDialogProps {
	orderNumber: string | null
	deleting: boolean
	onConfirm: () => void
	onCancel: () => void
}

/**
 * In-app confirmation for deleting a pending order. Replaces window.confirm,
 * which blocks the page and is easy to dismiss by accident on touch screens.
 */
export function DeleteOrderDialog({
	orderNumber,
	deleting,
	onConfirm,
	onCancel,
}: DeleteOrderDialogProps): React.ReactElement {
	return (
		<AlertDialog
			open={orderNumber !== null}
			onOpenChange={open => {
				if (!open && !deleting) onCancel()
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Delete order {orderNumber}?</AlertDialogTitle>
					<AlertDialogDescription>
						The warehouse will no longer see this request. This can&apos;t be
						undone.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel className='h-11' disabled={deleting}>
						Keep order
					</AlertDialogCancel>
					{/* A plain Button so the dialog stays open while the request runs */}
					<Button
						onClick={onConfirm}
						disabled={deleting}
						className='h-11 bg-red-600 text-white hover:bg-red-700'
					>
						{deleting && <Loader2 className='size-4 animate-spin' />}
						Delete order
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
