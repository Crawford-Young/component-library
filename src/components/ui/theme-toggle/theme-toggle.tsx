import * as React from 'react'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

/** The themes a press can ask for. */
export type ThemeToggleTheme = 'light' | 'dark'

export interface ThemeToggleProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  /**
   * The theme on screen, e.g. `resolvedTheme` from next-themes' `useTheme()`. `undefined`, or any
   * value other than `light` / `dark`, draws no icon in a box of the same size.
   */
  readonly theme: string | undefined
  /** Called with the theme a press asks for; next-themes' `setTheme` fits as is. */
  readonly onThemeChange: (theme: ThemeToggleTheme) => void
  /** Tooltip content. Defaults to "Switch to dark theme" / "Switch to light theme". */
  readonly tooltip?: React.ReactNode
  /**
   * The side the tooltip opens on when there is room, `top` by default. In a sidebar footer pass
   * `right`, so it doesn't cover the button above.
   */
  readonly tooltipSide?: React.ComponentPropsWithoutRef<typeof TooltipContent>['side']
}

const DEFAULT_LABEL = 'Toggle theme'

const subscribeNever = (): (() => void) => () => undefined

/** False on the server and in the hydration render, true after. */
function useHydrated(): boolean {
  return React.useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  )
}

/**
 * Icon button that switches between the light and dark theme. Controlled: the app owns the theme
 * (`theme` / `onThemeChange`), so the library needs no theme package.
 *
 * Safe to server-render with next-themes' values as they are: the theme is read only after
 * hydration, and until then the button has its final size and name, so nothing shifts or
 * mismatches. The name stays the same in every state (`aria-label` to translate it); the tooltip
 * says what a press does. It carries its own `TooltipProvider`, so none is needed around it.
 */
export const ThemeToggle = React.forwardRef<HTMLButtonElement, ThemeToggleProps>(
  (
    {
      theme,
      onThemeChange,
      tooltip,
      tooltipSide,
      onClick,
      'aria-label': ariaLabel = DEFAULT_LABEL,
      ...props
    },
    ref,
  ) => {
    const hydrated = useHydrated()
    const shown = hydrated && (theme === 'light' || theme === 'dark') ? theme : undefined
    const next: ThemeToggleTheme = shown === 'dark' ? 'light' : 'dark'

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event)
      if (!event.defaultPrevented) onThemeChange(next)
    }

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              ref={ref}
              type="button"
              variant="ghost"
              size="icon"
              aria-label={ariaLabel}
              onClick={handleClick}
              {...props}
            >
              <span aria-hidden="true" className="size-4 shrink-0">
                {shown === 'light' && <Sun className="size-4" />}
                {shown === 'dark' && <Moon className="size-4" />}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side={tooltipSide}>
            {tooltip ?? (shown === undefined ? ariaLabel : `Switch to ${next} theme`)}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  },
)
ThemeToggle.displayName = 'ThemeToggle'
