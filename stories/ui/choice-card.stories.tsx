import type { Meta, StoryObj } from '@storybook/react'
import { Building2, User, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ChoiceCard } from '@/components/ui/choice-card'
import { RadioGroup } from '@/components/ui/radio-group'

const meta: Meta<typeof ChoiceCard> = {
  title: 'Inputs/ChoiceCard',
  component: ChoiceCard,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof ChoiceCard>

export const Default: Story = {
  render: () => (
    <RadioGroup aria-label="Plan" defaultValue="team" className="max-w-sm">
      <ChoiceCard
        value="solo"
        title="Solo"
        description="One calendar, one person."
        icon={<User />}
      />
      <ChoiceCard
        value="team"
        title="Team"
        description="Shared calendars for up to 20 people."
        icon={<Users />}
      />
      <ChoiceCard
        value="org"
        title="Organisation"
        description="Not available in your region."
        icon={<Building2 />}
        disabled
      />
    </RadioGroup>
  ),
}

/** The selected card stays quieter than the one solid button that submits it. */
export const BesidePrimaryButton: Story = {
  render: () => (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Session length</CardTitle>
      </CardHeader>
      <CardContent>
        <RadioGroup aria-label="Session length" defaultValue="50" className="grid-cols-3">
          <ChoiceCard value="25" title="25 min" />
          <ChoiceCard value="50" title="50 min" />
          <ChoiceCard value="90" title="90 min" />
        </RadioGroup>
      </CardContent>
      <CardFooter>
        <Button>Start session</Button>
      </CardFooter>
    </Card>
  ),
}
