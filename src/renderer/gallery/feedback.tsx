import { Button } from '../ui/button'
import { Badge, DurationBadge } from '../ui/badge'
import { EmptyState } from '../ui/empty-state'
import { Kbd } from '../ui/kbd'
import { LevelMeter } from '../ui/level-meter'
import { LogoMark } from '../ui/logo'
import { ProgressBar, ProgressRing } from '../ui/progress'
import { Skeleton } from '../ui/skeleton'
import { SourceCard, SourceGrid, SourceGridSkeleton } from '../ui/source-card'
import { Toast } from '../ui/toast'
import { Section, State } from './section'

const nothing = (): void => undefined

export function FeedbackPage(): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-6">
      <Section title="Source card">
        <SourceGrid label="Sources" value="selected" onChange={nothing}>
          <SourceCard
            value="selected"
            name="Display 1"
            detail="1920 × 1080 · Primary"
            thumbnail={null}
          />
          <SourceCard
            value="default"
            name="A very long window title that has to be cut"
            detail="1366 × 768"
            thumbnail={null}
          />
          <SourceCard value="disabled" name="Display 3" thumbnail={null} disabled />
        </SourceGrid>
        <SourceGridSkeleton />
      </Section>

      <div className="flex flex-col gap-6">
        <Section title="Level meter">
          <LevelMeter label="Silent" level={0} />
          <LevelMeter label="Normal" level={0.6} />
          <LevelMeter label="Loud" level={1} />
        </Section>
        <Section title="Progress">
          <ProgressBar label="Export" value={0.4} />
          <div className="flex items-center gap-4">
            <ProgressRing label="Preparing" value={0.7} />
            <Skeleton className="h-9 w-40" />
          </div>
        </Section>
        <Section title="Badges, keys and logo">
          <div className="flex flex-wrap items-center gap-3">
            <Badge>Standard</Badge>
            <Badge tone="success">Saved</Badge>
            <Badge tone="warning">Paused</Badge>
            <Badge tone="rec">Recording</Badge>
            <DurationBadge>12:04</DurationBadge>
            <Kbd keys={['Ctrl', 'Shift', 'R']} />
            <LogoMark size={32} />
          </div>
        </Section>
      </div>

      <Section title="Toast">
        <Toast
          title="Recording saved"
          name="Bix 2026-12-07 at 14.32.05.mp4"
          onDismiss={nothing}
          actions={
            <>
              <Button size="sm">Open</Button>
              <Button size="sm" variant="ghost">
                Show in folder
              </Button>
            </>
          }
        />
      </Section>

      <Section title="Empty state">
        <State name="Nothing to show">
          <EmptyState
            title="No recordings yet"
            description="Your videos appear here."
            action={<Button variant="primary">Record now</Button>}
          />
        </State>
      </Section>
    </div>
  )
}
