import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

const WORK_MS = 1200

const meta: Meta<typeof ConfirmDialog> = {
  title: 'Dialogs/ConfirmDialog',
  component: ConfirmDialog,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof ConfirmDialog>

export const Default: Story = {
  args: {
    trigger: <Button variant="outline">Archive goal</Button>,
    title: 'Archive this goal?',
    description: 'It leaves your list. You can restore it at any time.',
    confirmLabel: 'Archive',
    onConfirm: () => undefined,
  },
}

export const Destructive: Story = {
  args: {
    trigger: <Button variant="outline">Delete goal</Button>,
    title: 'Delete "Run 5k"?',
    description: (
      <>
        <p>This cannot be undone. You also lose:</p>
        <ul className="mt-2 list-disc pl-5 text-left">
          <li>12 check-ins</li>
          <li>its place in your weekly review</li>
        </ul>
      </>
    ),
    confirmLabel: 'Delete goal',
    tone: 'destructive',
    onConfirm: () => undefined,
  },
}

/** A promise that never settles: the pending look, which cannot be confirmed again or dismissed. */
export const Pending: Story = {
  args: {
    trigger: <Button variant="outline">Disconnect calendar</Button>,
    title: 'Disconnect this calendar?',
    description: 'Imported events stay where they are.',
    confirmLabel: 'Disconnect',
    pendingLabel: 'Disconnecting…',
    tone: 'destructive',
    onConfirm: () => new Promise<void>(() => undefined),
  },
}

function StaysOpenOnFailureDemo(): React.JSX.Element {
  const [open, setOpen] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function remove(): Promise<void> {
    const retrying = error !== null
    await new Promise((resolve) => setTimeout(resolve, WORK_MS))
    if (retrying) return
    setError('Could not reach the server. Try again.')
    throw new Error('offline')
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
      >
        Remove member
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Remove this member?"
        description={
          <>
            They lose access at once.
            {error !== null && (
              <span role="alert" className="mt-2 block text-destructive-text">
                {error}
              </span>
            )}
          </>
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        tone="destructive"
        onConfirm={remove}
      />
    </>
  )
}

/** Controlled, without a trigger. The first try fails and the dialog stays open; the second works. */
export const StaysOpenOnFailure: Story = { render: () => <StaysOpenOnFailureDemo /> }

const DRAFTS = ['Spring plan', 'Budget', 'Reading list'] as const

function QueueDemo(): React.JSX.Element {
  const [queue, setQueue] = React.useState<readonly string[]>([])
  const [deleted, setDeleted] = React.useState<readonly string[]>([])
  return (
    <div className="flex flex-col items-center gap-3">
      <Button
        variant="outline"
        onClick={() => {
          setDeleted([])
          setQueue(DRAFTS)
        }}
      >
        Review drafts
      </Button>
      <p className="text-sm text-muted-foreground">
        Deleted: {deleted.length === 0 ? 'none' : deleted.join(', ')}
      </p>
      <ConfirmDialog
        open={queue.length > 0}
        onOpenChange={() => setQueue((rest) => rest.slice(1))}
        title={`Delete ${queue[0] ?? 'draft'}?`}
        description="This cannot be undone."
        confirmLabel="Delete"
        tone="destructive"
        onConfirm={() => setDeleted((done) => [...done, queue[0]!])}
      />
    </div>
  )
}

/**
 * One dialog that asks about several items in turn. A double click on the confirm button, or a held
 * Enter, answers only the question it started on.
 */
export const Queue: Story = { render: () => <QueueDemo /> }
