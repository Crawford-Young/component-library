import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { TaskTimeFields } from '@/components/ui/task-time-fields'
import type { TaskTimeFieldsProps } from '@/components/ui/task-time-fields'

const meta: Meta<typeof TaskTimeFields> = {
  title: 'Inputs/TaskTimeFields',
  component: TaskTimeFields,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof TaskTimeFields>

function ControlledTaskTimeFields({
  initialStart = '09:00',
  initialEnd = '10:00',
  ...props
}: Partial<TaskTimeFieldsProps> & { initialStart?: string; initialEnd?: string }) {
  const [date, setDate] = useState<Date | undefined>(new Date())
  const [startTime, setStartTime] = useState(initialStart)
  const [endTime, setEndTime] = useState(initialEnd)

  return (
    <div className="w-[min(20rem,calc(100vw-2rem))]">
      <TaskTimeFields
        date={date}
        onDateChange={setDate}
        startTime={startTime}
        onStartTimeChange={setStartTime}
        endTime={endTime}
        onEndTimeChange={setEndTime}
        {...props}
      />
    </div>
  )
}

export const Default: Story = {
  render: () => <ControlledTaskTimeFields />,
}

export const NoDate: Story = {
  render: () => <ControlledTaskTimeFields showDate={false} />,
}

export const TwentyFourHour: Story = {
  name: '24-hour time',
  render: () => <ControlledTaskTimeFields use24h />,
}

/** The error is about the end time alone, so only that input is marked and described. */
export const EndTimeError: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <ControlledTaskTimeFields
        showDate={false}
        initialStart="10:00"
        initialEnd="09:00"
        invalidField="end"
        aria-invalid
        aria-describedby="end-time-error"
      />
      <p id="end-time-error" className="text-sm text-destructive-text">
        End time must be after start time.
      </p>
    </div>
  ),
}
