import type { Meta, StoryObj } from '@storybook/react'
import { AgentNodeRing } from '@/components/ui/agent-node-ring'

const states = ['working', 'needs-you', 'idle', 'done'] as const

const meta: Meta<typeof AgentNodeRing> = {
  title: 'Display/AgentNodeRing',
  component: AgentNodeRing,
  tags: ['autodocs'],
  argTypes: {
    state: { control: 'select', options: states },
    size: { control: 'select', options: ['root', 'default', 'dense'] },
    context: { control: { type: 'range', min: 0, max: 100 } },
  },
}

export default meta
type Story = StoryObj<typeof AgentNodeRing>

export const Default: Story = {
  args: {
    name: 'implementer',
    state: 'working',
    charge: 'strate#62',
    cost: '$7.10',
    context: 42,
  },
}

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-8">
      <AgentNodeRing
        name="implementer"
        state="working"
        charge="strate#62"
        cost="$7.10"
        context={42}
      />
      <AgentNodeRing
        name="reviewer"
        state="needs-you"
        charge="strate#63"
        cost="$2.40"
        context={84}
      />
      <AgentNodeRing name="tester" state="idle" charge="strate#64" cost="$0.80" context={97} />
      <AgentNodeRing name="recon" state="done" charge="strate#65" cost="$1.15" context={12} />
    </div>
  ),
}

export const Root: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-10">
      <AgentNodeRing
        size="root"
        name="director"
        state="working"
        charge="strate#62"
        cost="$7.10"
        context={42}
      />
      <AgentNodeRing
        size="root"
        name="director"
        state="working"
        selected
        charge="strate#62"
        cost="$7.10"
        context={42}
      />
      <AgentNodeRing
        size="root"
        name="director"
        state="needs-you"
        charge="strate#62"
        cost="$7.10"
        context={84}
      />
    </div>
  ),
}

export const RootIdle: Story = {
  args: {
    size: 'root',
    name: 'director',
    state: 'idle',
    charge: 'strate#62',
    cost: '$7.10',
    context: 42,
  },
}

export const RootDone: Story = {
  args: {
    size: 'root',
    name: 'director',
    state: 'done',
    charge: 'strate#62',
    cost: '$7.10',
    context: 42,
  },
}

export const DefaultSelected: Story = {
  args: { ...Default.args, selected: true },
}

export const NoContext: Story = {
  args: { name: 'implementer', state: 'idle', charge: 'strate#62', cost: '$0.00' },
}

export const Dense: Story = {
  render: () => (
    <div className="flex flex-col gap-8">
      <div data-row-size="24" className="flex items-center gap-4">
        {states.map((s) => (
          <AgentNodeRing
            key={s}
            size="dense"
            className="size-6"
            name="implementer"
            state={s}
            context={42}
          />
        ))}
      </div>
      <div data-row-size="12" className="flex items-center gap-6">
        {states.map((s) => (
          <AgentNodeRing
            key={s}
            size="dense"
            className="size-3"
            name="implementer"
            state={s}
            context={42}
          />
        ))}
      </div>
    </div>
  ),
}

/** A selected needs-you dot, for checking that focus keeps both the halo and the selection. */
export const DenseSelected: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <AgentNodeRing size="dense" className="size-6" name="implementer" state="needs-you" />
      <AgentNodeRing size="dense" className="size-6" name="reviewer" state="needs-you" selected />
    </div>
  ),
}

const ZOOM = 1 / 3
const HALO_SCREEN_PX = 2

/**
 * A canvas at 1/3 zoom (#219). Top row: default halos, which scale down to about 0.7px on
 * screen. Bottom row: `haloWidth={HALO_SCREEN_PX / ZOOM}`, so the needs-you halo stays 2px
 * on screen at every size.
 */
export const ZoomedOut: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {[undefined, HALO_SCREEN_PX / ZOOM].map((haloWidth) => (
        <div key={String(haloWidth)} className="flex h-20 items-start gap-4">
          <span className="w-44 shrink-0 text-sm text-muted-foreground">
            {haloWidth === undefined ? 'default halo' : 'haloWidth = 2 / zoom'}
          </span>
          <div
            data-zoom-row={haloWidth === undefined ? 'default' : 'compensated'}
            className="flex origin-top-left items-center gap-16"
            style={{ transform: `scale(${ZOOM})` }}
          >
            <AgentNodeRing size="root" name="director" state="needs-you" haloWidth={haloWidth} />
            <AgentNodeRing name="implementer" state="needs-you" haloWidth={haloWidth} />
            <AgentNodeRing
              size="dense"
              className="size-6"
              name="tester"
              state="needs-you"
              haloWidth={haloWidth}
            />
            <AgentNodeRing name="reviewer" state="working" haloWidth={haloWidth} />
          </div>
        </div>
      ))}
    </div>
  ),
}

export const Static: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`interactive={false}`: the same look on a plain `<div>` for a node with nothing to open. Not focusable, not a button; name, state, context and detail still read as its text.',
      },
    },
  },
  render: () => (
    <div className="flex flex-wrap items-start gap-8">
      <AgentNodeRing
        interactive={false}
        size="root"
        name="director"
        state="working"
        charge="strate#62"
        cost="$7.10"
        context={42}
      />
      <AgentNodeRing
        interactive={false}
        name="reviewer"
        state="needs-you"
        charge="strate#63"
        cost="$2.40"
        context={84}
        selected
      />
      <AgentNodeRing interactive={false} name="tester" state="idle" context={97} />
      <div className="flex items-center gap-3 pt-2">
        <AgentNodeRing interactive={false} size="dense" name="recon" state="done" />
        <AgentNodeRing interactive={false} size="dense" name="reviewer" state="needs-you" />
      </div>
    </div>
  ),
}

const parityStates = ['working', 'needs-you', 'idle', 'done'] as const
const paritySizes = ['root', 'default', 'dense'] as const

export const StaticParity: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Each size and state as an interactive node (left) beside its static twin (right).',
      },
    },
  },
  render: () => (
    <div className="flex flex-col gap-4">
      {paritySizes.flatMap((size) =>
        parityStates.map((state) => (
          <div key={`${size}-${state}`} data-parity={`${size}-${state}`} className="flex gap-8">
            <AgentNodeRing size={size} state={state} name="node" cost="$1" context={60} selected />
            <AgentNodeRing
              interactive={false}
              size={size}
              state={state}
              name="node"
              cost="$1"
              context={60}
              selected
            />
          </div>
        )),
      )}
    </div>
  ),
}
