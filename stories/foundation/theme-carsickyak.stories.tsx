import type { Meta, StoryObj } from '@storybook/react'

import { Badge } from '../../src/components/ui/badge'
import { Button } from '../../src/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../src/components/ui/card'
import { ChoiceCard } from '../../src/components/ui/choice-card'
import { Input } from '../../src/components/ui/input'
import { RadioGroup } from '../../src/components/ui/radio-group'
import { Toggle } from '../../src/components/ui/toggle'
import '../../src/styles/themes/carsickyak.css'

const meta: Meta = {
  title: 'Foundation/CarsickYakTheme',
  parameters: { layout: 'padded' },
}
export default meta

function ThemeSample(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-background p-6 text-foreground">
      <h2 className="text-xl font-semibold">CarsickYak theme</h2>
      <p className="text-muted-foreground">
        Muted secondary text on background with{' '}
        <span className="font-medium text-accent-text">accent text</span>.
      </p>
      <div className="rounded bg-surface-raised px-3 py-2 text-sm text-muted-foreground">
        Muted text on raised surface — clears WCAG AA in both modes.
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Badge>Badge</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Surface card</CardTitle>
        </CardHeader>
        <CardContent>
          <Input placeholder="Input on surface" aria-label="Sample input" />
        </CardContent>
      </Card>
    </div>
  )
}

export const Light: StoryObj = {
  render: () => (
    <div className="theme-carsickyak">
      <ThemeSample />
    </div>
  ),
}

export const Dark: StoryObj = {
  render: () => (
    <div className="theme-carsickyak dark">
      <ThemeSample />
    </div>
  ),
}

/** The tinted looks: Toggle on, a selected ChoiceCard, subtle badges. */
function TintSample(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4 bg-background p-6 text-foreground">
      <div className="flex gap-2">
        <Toggle defaultPressed>Default on</Toggle>
        <Toggle variant="outline" defaultPressed>
          Outline on
        </Toggle>
      </div>
      <RadioGroup aria-label="Plan" defaultValue="team" className="max-w-sm">
        <ChoiceCard value="solo" title="Solo" description="One calendar, one person." />
        <ChoiceCard value="team" title="Team" description="Shared calendars." />
      </RadioGroup>
      <div className="flex flex-wrap gap-2">
        <Badge variant="success-subtle">Checks passed</Badge>
        <Badge variant="warning-subtle">Needs review</Badge>
        <Badge variant="destructive-subtle">Failed</Badge>
        <Badge variant="info-subtle">Queued</Badge>
      </div>
    </div>
  )
}

export const TintsLight: StoryObj = {
  render: () => (
    <div className="theme-carsickyak">
      <TintSample />
    </div>
  ),
}

export const TintsDark: StoryObj = {
  render: () => (
    <div className="theme-carsickyak dark">
      <TintSample />
    </div>
  ),
}
