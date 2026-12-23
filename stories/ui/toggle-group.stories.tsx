import type { Meta, StoryObj } from '@storybook/react'
import {
  Bold,
  Italic,
  Underline,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Home,
  Map as MapIcon,
  Music,
  Settings,
} from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

const meta: Meta<typeof ToggleGroup> = {
  title: 'Inputs/ToggleGroup',
  component: ToggleGroup,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof ToggleGroup>

export const TouchRail: Story = {
  render: () => (
    <ToggleGroup
      type="single"
      orientation="vertical"
      size="touch"
      aria-label="Navigation"
      defaultValue="home"
    >
      <ToggleGroupItem value="home">
        <Home />
        <span>Home</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="music">
        <Music />
        <span>Music</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="map">
        <MapIcon />
        <span>Map</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="settings">
        <Settings />
        <span>Settings</span>
      </ToggleGroupItem>
    </ToggleGroup>
  ),
}

export const Default: Story = {
  render: () => (
    <ToggleGroup type="single" defaultValue="center" aria-label="Text alignment">
      <ToggleGroupItem value="left" aria-label="Align left">
        <AlignLeft className="h-4 w-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="center" aria-label="Align center">
        <AlignCenter className="h-4 w-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="right" aria-label="Align right">
        <AlignRight className="h-4 w-4" />
      </ToggleGroupItem>
    </ToggleGroup>
  ),
}

/** `disallowDeselect`: pressing the selected item does nothing, so one always stays selected. */
export const AlwaysOneSelected: Story = {
  render: () => (
    <ToggleGroup type="single" defaultValue="week" disallowDeselect aria-label="Range">
      <ToggleGroupItem value="day">Day</ToggleGroupItem>
      <ToggleGroupItem value="week">Week</ToggleGroupItem>
      <ToggleGroupItem value="month">Month</ToggleGroupItem>
    </ToggleGroup>
  ),
}

/** `type="multiple"` renders a `toolbar`; each item is a button with `aria-pressed`. */
export const Multiple: Story = {
  render: () => (
    <ToggleGroup type="multiple" defaultValue={['bold']} aria-label="Text formatting">
      <ToggleGroupItem value="bold" aria-label="Bold">
        <Bold className="h-4 w-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="italic" aria-label="Italic">
        <Italic className="h-4 w-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="underline" aria-label="Underline">
        <Underline className="h-4 w-4" />
      </ToggleGroupItem>
    </ToggleGroup>
  ),
}

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', Icon: AlignLeft },
  { value: 'center', label: 'Align center', Icon: AlignCenter },
  { value: 'right', label: 'Align right', Icon: AlignRight },
] as const

/** Each item is a tooltip's trigger. The selected one keeps its look. */
export const WithTooltips: Story = {
  render: () => (
    <TooltipProvider>
      <ToggleGroup type="single" defaultValue="left" aria-label="Alignment">
        {ALIGNMENTS.map(({ value, label, Icon }) => (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <ToggleGroupItem value={value} aria-label={label}>
                <Icon className="h-4 w-4" />
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>
    </TooltipProvider>
  ),
}
