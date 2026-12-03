import type { Meta, StoryObj } from '@storybook/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

const meta: Meta<typeof Alert> = {
  title: 'Feedback/Alert',
  component: Alert,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'success', 'warning', 'destructive', 'info'],
    },
  },
}

export default meta
type Story = StoryObj<typeof Alert>

export const Default: Story = {
  render: () => (
    <Alert>
      <AlertTitle>Heads up</AlertTitle>
      <AlertDescription>You can add components to your app using the CLI.</AlertDescription>
    </Alert>
  ),
}

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-4 w-96">
      {(['default', 'success', 'warning', 'destructive', 'info'] as const).map((variant) => (
        <Alert key={variant} variant={variant}>
          <AlertTitle className="capitalize">{variant}</AlertTitle>
          <AlertDescription>This is a {variant} alert message.</AlertDescription>
        </Alert>
      ))}
    </div>
  ),
}

export const DestructiveWithLink: Story = {
  render: () => (
    <Alert variant="destructive" className="w-96">
      <div className="space-y-1">
        <AlertTitle>Connection failed</AlertTitle>
        <AlertDescription>
          Could not reach the microphone.{' '}
          <Button variant="link" className="h-auto p-0">
            Retry setup
          </Button>{' '}
          or <a href="#help">view permissions guide</a>.
        </AlertDescription>
      </div>
    </Alert>
  ),
}
