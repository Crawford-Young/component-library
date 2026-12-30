import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

const stories = [
  { name: 'Alert', id: 'feedback-alert--default' },
  { name: 'Alert DestructiveWithLink', id: 'feedback-alert--destructive-with-link' },
  { name: 'CarsickYakTheme Light', id: 'foundation-carsickyaktheme--light' },
  { name: 'CarsickYakTheme Dark', id: 'foundation-carsickyaktheme--dark' },
  { name: 'Avatar', id: 'display-avatar--with-fallback' },
  { name: 'Badge', id: 'display-badge--default' },
  // #249: compact size in a phone column.
  { name: 'TimeInput Compact', id: 'ui-timeinput--compact' },
  { name: 'Badge Warning', id: 'display-badge--warning' },
  { name: 'Badge Success', id: 'display-badge--success' },
  { name: 'Button', id: 'inputs-button--default' },
  { name: 'Card', id: 'display-card--default' },
  { name: 'Checkbox', id: 'inputs-checkbox--default' },
  { name: 'Dialog', id: 'overlays-dialog--default' },
  { name: 'Input', id: 'inputs-input--default' },
  { name: 'Label', id: 'form-label--default' },
  { name: 'Popover', id: 'overlays-popover--default' },
  { name: 'Progress', id: 'feedback-progress--default' },
  { name: 'Progress custom max', id: 'feedback-progress--custom-max' },
  { name: 'RadioGroup', id: 'inputs-radiogroup--default' },
  { name: 'Select', id: 'inputs-select--default' },
  { name: 'Select LongList', id: 'inputs-select--long-list' },
  { name: 'Separator', id: 'display-separator--horizontal' },
  { name: 'Skeleton', id: 'display-skeleton--default' },
  { name: 'Spinner', id: 'display-spinner--default' },
  { name: 'Switch', id: 'inputs-switch--default' },
  { name: 'Textarea', id: 'inputs-textarea--default' },
  { name: 'Tooltip', id: 'overlays-tooltip--default' },
  { name: 'AlertDialog', id: 'overlays-alertdialog--default' },
  { name: 'Sheet', id: 'overlays-sheet--default' },
  { name: 'DropdownMenu', id: 'menus-dropdownmenu--default' },
  { name: 'DropdownMenu LongList', id: 'menus-dropdownmenu--long-list' },
  { name: 'ContextMenu', id: 'menus-contextmenu--default' },
  { name: 'ContextMenu LongList', id: 'menus-contextmenu--long-list' },
  { name: 'Tabs', id: 'navigation-tabs--default' },
  { name: 'Accordion', id: 'disclosure-accordion--default' },
  { name: 'Collapsible', id: 'disclosure-collapsible--default' },
  { name: 'NavigationMenu', id: 'navigation-navigationmenu--default' },
  { name: 'ScrollArea', id: 'layout-scrollarea--default' },
  { name: 'AspectRatio', id: 'layout-aspectratio--default' },
  { name: 'Table', id: 'data-table--default' },
  { name: 'Breadcrumb', id: 'navigation-breadcrumb--default' },
  { name: 'Pagination', id: 'navigation-pagination--default' },
  { name: 'Slider', id: 'inputs-slider--default' },
  { name: 'FormField', id: 'form-formfield--default' },
  { name: 'FormField WithError', id: 'form-formfield--with-error' },
  { name: 'Toggle', id: 'inputs-toggle--default' },
  { name: 'ToggleGroup', id: 'inputs-togglegroup--default' },
  { name: 'ToggleGroup Multiple', id: 'inputs-togglegroup--multiple' },
  { name: 'Command', id: 'menus-command--default' },
  { name: 'CommandDialog', id: 'menus-command--in-dialog' },
  { name: 'Combobox', id: 'menus-combobox--default' },
  { name: 'Toaster', id: 'overlays-toast--default' },
  { name: 'Toaster actions', id: 'overlays-toast--with-actions' },
  { name: 'Toaster rich colours', id: 'overlays-toast--rich-colors' },
  { name: 'Toaster custom options', id: 'overlays-toast--custom-options' },
  { name: 'Toaster custom content', id: 'overlays-toast--custom-content' },
  { name: 'DatePicker', id: 'inputs-datepicker--default' },
  { name: 'MiniMonth', id: 'inputs-minimonth--default' },
  { name: 'MiniMonth Interactive', id: 'inputs-minimonth--interactive' },
  { name: 'MiniMonth SelectHeader', id: 'inputs-minimonthselectheader--select-header' },
  { name: 'MiniMonth Touch', id: 'inputs-minimonthselectheader--touch' },
  { name: 'MiniMonth CustomHeader', id: 'inputs-minimonthselectheader--custom-header' },
  { name: 'CalendarViewSwitcher', id: 'inputs-calendarviewswitcher--default' },
  { name: 'CalendarViewSwitcher Touch', id: 'inputs-calendarviewswitcher--touch' },
  { name: 'MonthCalendarView', id: 'data-monthcalendarview--default' },
  { name: 'MonthCalendarView ManyEvents', id: 'data-monthcalendarview--many-events' },
  { name: 'MonthCalendarView WithSelection', id: 'data-monthcalendarview--with-selection' },
  // #277: per-event colorHex pills.
  { name: 'MonthCalendarView CustomColors', id: 'data-monthcalendarview--custom-colors' },
  { name: 'PaginationControl', id: 'data-paginationcontrol--few-pages' },
  { name: 'DataTable', id: 'data-datatable--default' },
  { name: 'DataTable TreeRows', id: 'data-datatable--tree-rows' },
  { name: 'DataTable TreeRowsControlled', id: 'data-datatable--tree-rows-controlled' },
  { name: 'DataTable PinnedFirstColumn', id: 'data-datatable--pinned-first-column' },
  { name: 'DataTable EmptyWide', id: 'data-datatable--empty-wide' },
  { name: 'DataTable EmptyWideUnpinned', id: 'data-datatable--empty-wide-unpinned' },
  { name: 'ErrorPage', id: 'feedback-errorboundary--not-found' },
  { name: 'RouteErrorFallback', id: 'feedback-routeerrorfallback--with-home-link' },
  { name: 'CountUp', id: 'display-countup--default' },
  { name: 'BentoGrid', id: 'layout-bentogrid--default' },
  { name: 'Timeline', id: 'display-timeline--default' },
  { name: 'WeekCalendarView', id: 'data-weekcalendarview--default' },
  { name: 'WeekCalendarView PerDayWindows', id: 'data-weekcalendarview--per-day-windows' },
  { name: 'WeekCalendarView EditAndDelete', id: 'data-weekcalendarview--edit-and-delete' },
  {
    name: 'WeekCalendarView CreateEventPopover',
    id: 'data-weekcalendarview--create-event-popover',
  },
  {
    name: 'WeekCalendarView CreateEventPopoverActivityPicker',
    id: 'data-weekcalendarview--create-event-popover-activity-picker',
  },
  {
    name: 'WeekCalendarView CreateRequestReopen',
    id: 'data-weekcalendarview--create-request-reopen',
  },
  { name: 'WeekCalendarView DuplicateAction', id: 'data-weekcalendarview--duplicate-action' },
  { name: 'WeekCalendarView PhoneWidth', id: 'data-weekcalendarview--phone-width' },
  // #222: every chip handler wired; tests/e2e/calendar-a11y.spec.ts adds target-size, both themes.
  { name: 'WeekCalendarView QuickActions', id: 'data-weekcalendarview--quick-actions' },
  // #179: the remaining WeekCalendarView stories, dark here and light in lightToneStories.
  {
    name: 'WeekCalendarView AllDay',
    id: 'data-weekcalendarview--all-day',
  },
  {
    name: 'WeekCalendarView AllDayClickable',
    id: 'data-weekcalendarview--all-day-clickable',
  },
  {
    name: 'WeekCalendarView AllDayLongLocked',
    id: 'data-weekcalendarview--all-day-long-locked',
  },
  {
    name: 'WeekCalendarView AllDayLongLockedClickable',
    id: 'data-weekcalendarview--all-day-long-locked-clickable',
  },
  {
    name: 'WeekCalendarView AllHoursToggle',
    id: 'data-weekcalendarview--all-hours-toggle',
  },
  {
    name: 'WeekCalendarView CreateEventPopoverActivityPickerNoNewActivity',
    id: 'data-weekcalendarview--create-event-popover-activity-picker-no-new-activity',
  },
  {
    name: 'WeekCalendarView CustomDisplay',
    id: 'data-weekcalendarview--custom-display',
  },
  {
    name: 'WeekCalendarView HoverShrinkCreate',
    id: 'data-weekcalendarview--hover-shrink-create',
  },
  {
    name: 'WeekCalendarView Interactive',
    id: 'data-weekcalendarview--interactive',
  },
  {
    name: 'WeekCalendarView Overlapping',
    id: 'data-weekcalendarview--overlapping',
  },
  {
    name: 'WeekCalendarView PerDayWindowsFullDay',
    id: 'data-weekcalendarview--per-day-windows-full-day',
  },
  {
    name: 'WeekCalendarView SleepMode',
    id: 'data-weekcalendarview--sleep-mode',
  },
  {
    name: 'WeekCalendarView Use24h',
    id: 'data-weekcalendarview--use-24-h',
  },
  { name: 'Kbd', id: 'display-kbd--default' },
  { name: 'HoverCard', id: 'overlays-hovercard--default' },
  { name: 'NumberInput', id: 'inputs-numberinput--default' },
  { name: 'CalendarEventChip', id: 'data-calendareventchip--default' },
  { name: 'CalendarEventChip DuplicateAction', id: 'data-calendareventchip--duplicate-action' },
  {
    name: 'CalendarEventChip NoExplicitWidth',
    id: 'data-calendareventchip--no-explicit-width',
  },
  { name: 'CalendarEventChip Completed', id: 'data-calendareventchip--completed' },
  {
    name: 'CalendarEventChip CompletableWithStreak',
    id: 'data-calendareventchip--completable-with-streak',
  },
  { name: 'CalendarNavBar', id: 'data-calendarnavbar--default' },
  { name: 'AppShell', id: 'layout-appshell--default' },
  // #245: the sidebar side of the bottom-nav shell (light entry and 390px entries below).
  { name: 'AppShell WithBottomNav', id: 'layout-appshell--with-bottom-nav' },
  // #568: overflowing static content in the shell's main (focusable scroll region).
  { name: 'AppShell StaticOverflow', id: 'layout-appshell--static-overflow' },
  { name: 'Sidebar', id: 'layout-sidebar--default' },
  { name: 'TopBar', id: 'layout-topbar--default' },
  { name: 'ChatPanel', id: 'overlays-chatpanel--with-fab' },
  { name: 'HeroCard', id: 'display-herocard--plan-your-week' },
  { name: 'StatChip', id: 'display-herocard--with-stat-chips' },
  { name: 'PageHeader', id: 'layout-pageutilities--header' },
  { name: 'StickyActionBar', id: 'layout-stickyactionbar--long-form' },
  { name: 'StickyActionBar InnerScroll', id: 'layout-stickyactionbar--inner-scroll' },
  { name: 'StickyActionBar InnerScrollTouch', id: 'layout-stickyactionbar--inner-scroll-touch' },
  { name: 'StickyActionBar ManyActions', id: 'layout-stickyactionbar--many-actions' },
  { name: 'FilterChip', id: 'layout-pageutilities--filters' },
  { name: 'EmptyState', id: 'layout-pageutilities--empty' },
  { name: 'XpBar', id: 'gamification-xpbar--seedling' },
  { name: 'PointBadge', id: 'gamification-xpbar--points' },
  { name: 'LeaderboardTable', id: 'gamification-leaderboard--table' },
  { name: 'ScoreHistory', id: 'gamification-leaderboard--history' },
  { name: 'TokenChip Normal', id: 'ui-tokenchip--normal' },
  { name: 'TokenChip Low', id: 'ui-tokenchip--low' },
  { name: 'TokenChip Zero', id: 'ui-tokenchip--zero' },
  { name: 'TokenCost', id: 'ui-tokencost--default' },
  { name: 'ActionConfirmCard Pending', id: 'ui-actionconfirmcard--pending' },
  { name: 'ActionConfirmCard Goal', id: 'ui-actionconfirmcard--goal' },
  { name: 'ActionConfirmCard Event', id: 'ui-actionconfirmcard--event' },
  { name: 'ScrollReveal', id: 'motion-scrollreveal--default' },
  { name: 'StaggerReveal', id: 'motion-staggerreveal--default' },
  { name: 'ProgressLine', id: 'feedback-progressline--active' },
  { name: 'StreakBadge', id: 'display-streakbadge--short' },
  { name: 'TaskTimeFields', id: 'inputs-tasktimefields--default' },
  { name: 'TaskTimeFields EndError', id: 'inputs-tasktimefields--end-time-error' },
  { name: 'ActivityCard', id: 'display-activitycard--task-pending' },
  { name: 'BorderTrace', id: 'feedback-bordertrace--default' },
  { name: 'BorderTraceOnButton', id: 'feedback-bordertrace--on-button' },
  { name: 'BrandSplash', id: 'feedback-brandsplash--with-quote' },
  { name: 'SplitText', id: 'display-splittext--default' },
  { name: 'MagneticButton', id: 'inputs-magneticbutton--default' },
  { name: 'CalendarEventChip AdornmentCluster', id: 'data-calendareventchip--adornment-cluster' },
  { name: 'CalendarEventChip LockedChip', id: 'data-calendareventchip--locked-chip' },
  { name: 'CalendarEventChip FocusRing', id: 'data-calendareventchip--focus-ring' },
  // #297: titles, locks and colour blocks at narrow widths (light-theme entry below).
  { name: 'CalendarEventChip NarrowTitles', id: 'data-calendareventchip--narrow-titles' },
  { name: 'CalendarEventChip TitleFirst', id: 'data-calendareventchip--title-first' },
  // #344: a one-line chip whose streak wraps away with its time (light and popover entries below).
  { name: 'CalendarEventChip ShortStreak', id: 'data-calendareventchip--short-streak' },
  {
    name: 'CalendarEventChip LongDescriptionReadOnly',
    id: 'data-calendareventchip--long-description-read-only',
  },
  // #345: short chips with room for a second line at hourHeight 100 (light-theme entry below).
  { name: 'WeekCalendarView LargeHourHeight', id: 'data-weekcalendarview--large-hour-height' },
  { name: 'WeekCalendarView ChipHeights', id: 'data-weekcalendarview--chip-heights' },
  { name: 'WeekCalendarView Subtitles', id: 'data-weekcalendarview--subtitles' },
  { name: 'CalendarEventChip CustomLockLabels', id: 'data-calendareventchip--custom-lock-labels' },
  {
    name: 'CalendarEventChip LockedNoCheckbox',
    id: 'data-calendareventchip--locked-no-checkbox',
  },
  {
    name: 'CalendarEventChip LockedNoLockToggle',
    id: 'data-calendareventchip--locked-no-lock-toggle',
  },
  {
    name: 'WeekCalendarView OvernightLocalVsUtc',
    id: 'data-weekcalendarview--overnight-local-vs-utc',
  },
  { name: 'WeekCalendarView ResyncToken', id: 'data-weekcalendarview--resync-token' },
  { name: 'WeekCalendarView DayView', id: 'data-weekcalendarview--day-view' },
  { name: 'WeekCalendarView FourDayView', id: 'data-weekcalendarview--four-day-view' },
  { name: 'WeekCalendarView ThreeDayPhone', id: 'data-weekcalendarview--three-day-phone' },
  {
    name: 'WeekCalendarView ThreeDayPhoneFixed',
    id: 'data-weekcalendarview--three-day-phone-fixed',
  },
  { name: 'WeekCalendarView Selection', id: 'data-weekcalendarview--selection' },
  { name: 'WeekCalendarView TouchSwipe', id: 'data-weekcalendarview--touch-swipe' },
  // #335: a 7-day week starting on its anchor date (light-theme entry below).
  { name: 'WeekCalendarView WeekAlignDate', id: 'data-weekcalendarview--week-align-date' },
  // #339: one widened day column (light-theme and 390px entries below).
  { name: 'WeekCalendarView ExpandedDate', id: 'data-weekcalendarview--expanded-date' },
  // #268: overlay layout and one-line short chips (light-theme entries below).
  { name: 'WeekCalendarView DenseWeek', id: 'data-weekcalendarview--dense-week' },
  { name: 'WeekCalendarView DenseDay', id: 'data-weekcalendarview--dense-day' },
  // #436: a selected overlay chip at the view's right edge.
  {
    name: 'WeekCalendarView DenseDaySelected',
    id: 'data-weekcalendarview--dense-day-selected',
  },
  // #436: selected chips ending where the grid ends, one also at the right edge.
  {
    name: 'WeekCalendarView DenseDaySelectedAtEnd',
    id: 'data-weekcalendarview--dense-day-selected-at-end',
  },
  // #277: per-event colorHex chips (light-theme entry below).
  { name: 'WeekCalendarView CustomColors', id: 'data-weekcalendarview--custom-colors' },
  // #269: events before and after the hour window (light-theme entry below).
  {
    name: 'WeekCalendarView OutsideHourWindow',
    id: 'data-weekcalendarview--outside-hour-window',
  },
  // #338: a fixed hour window with clipped chips (light-theme entry below).
  { name: 'WeekCalendarView FixedWindow', id: 'data-weekcalendarview--fixed-window' },
  // #371: events hidden by a fixed window, reached through "N while asleep" markers (light below).
  {
    name: 'WeekCalendarView FixedWindowSleepEvents',
    id: 'data-weekcalendarview--fixed-window-sleep-events',
  },
  // #287: same-colour nested overlays (light-theme entry below).
  { name: 'WeekCalendarView NestedOverlay', id: 'data-weekcalendarview--nested-overlay' },
  // #362: a same-start pair cascaded in a phone-width column (light-theme entry below).
  { name: 'WeekCalendarView NarrowOverlap', id: 'data-weekcalendarview--narrow-overlap' },
  // #367: three and four same-start events in a 640px grid.
  {
    name: 'WeekCalendarView NarrowOverlapGroups',
    id: 'data-weekcalendarview--narrow-overlap-groups',
  },
  // #389: a recurring Fri -> Mon series' continuation on the days before its next Friday (#382).
  {
    name: 'WeekCalendarView RecurringOvernightFromPreviousWeek',
    id: 'data-weekcalendarview--recurring-overnight-from-previous-week',
  },
  // #381: a multi-day event's middle day as a quarter-width strip (light and 390px entries below).
  {
    name: 'WeekCalendarView MultiDayContinuation',
    id: 'data-weekcalendarview--multi-day-continuation',
  },
  // #425: a first day from midnight as a strip (light entry below).
  {
    name: 'WeekCalendarView MultiDayFromMidnight',
    id: 'data-weekcalendarview--multi-day-from-midnight',
  },
  // #423: three middle-day strips sharing a day column (390px entries below).
  {
    name: 'WeekCalendarView MultiDayContinuationNarrow',
    id: 'data-weekcalendarview--multi-day-continuation-narrow',
  },
  // #430: five middle days on one day column, one "5 events continue" strip.
  {
    name: 'WeekCalendarView MultiDayContinuationMany',
    id: 'data-weekcalendarview--multi-day-continuation-many',
  },
  // #430: summary strips on five day columns, two showing a selected event's ring.
  {
    name: 'WeekCalendarView MultiDayContinuationManyDays',
    id: 'data-weekcalendarview--multi-day-continuation-many-days',
  },
  { name: 'ChatPanel WithActions', id: 'overlays-chatpanel--with-actions' },
  { name: 'ChatFab ClearOfStickyBar', id: 'overlays-chatfab--clear-of-sticky-bar' },
  { name: 'ChatFab LiftedBelowMd', id: 'overlays-chatfab--lifted-below-md' },
  { name: 'Combobox RichOptions', id: 'menus-combobox--rich-options' },
  { name: 'Combobox Labelled', id: 'menus-combobox--labelled' },
  { name: 'DatePicker CustomTrigger', id: 'inputs-datepicker--custom-trigger' },
  { name: 'DatePicker Range', id: 'inputs-datepicker--range' },
  { name: 'Table selected row', id: 'data-table--selected-row' },
  { name: 'ColorSwatchPicker', id: 'primitives-colorswatchpicker--default' },
  { name: 'ColorSwatchPicker Small', id: 'primitives-colorswatchpicker--small' },
  { name: 'FormDialog', id: 'dialogs-formdialog--default' },
  { name: 'FormDialog Pending', id: 'dialogs-formdialog--pending' },
  { name: 'ContextGauge Tones', id: 'feedback-contextgauge--tones' },
  { name: 'AgentNodeCard AllStates', id: 'display-agentnodecard--all-states' },
  { name: 'StatusDot AllVariants', id: 'display-statusdot--all-variants' },
  { name: 'StatusDot Labelled', id: 'display-statusdot--default' },
  { name: 'Resizable Horizontal', id: 'layout-resizable--horizontal' },
  { name: 'Resizable ThreePanelNested', id: 'layout-resizable--three-panel-nested' },
  { name: 'Transcript', id: 'display-transcript--default' },
  { name: 'Transcript Expanded', id: 'display-transcript--expanded' },
  { name: 'Transcript ToolStatuses', id: 'display-transcript--tool-statuses' },
  { name: 'Transcript NoteTones', id: 'display-transcript--note-tones' },
  { name: 'StackedBarChart', id: 'display-stackedbarchart--default' },
  { name: 'StackedBarChart Hours', id: 'display-stackedbarchart--hours' },
  { name: 'StackedBarChart Empty', id: 'display-stackedbarchart--empty' },
  { name: 'StackedBarChart MissingValues', id: 'display-stackedbarchart--missing-values' },
  { name: 'DayTimeline', id: 'display-daytimeline--default' },
  { name: 'DayTimeline CustomKinds', id: 'display-daytimeline--custom-kinds' },
  { name: 'DayTimeline MarksOnly', id: 'display-daytimeline--marks-only' },
  { name: 'DayTimeline Empty', id: 'display-daytimeline--empty' },
  { name: 'StatTile', id: 'display-stattile--default' },
  { name: 'StatTile Worse', id: 'display-stattile--worse' },
  { name: 'StatTile FlatLabel', id: 'display-stattile--flat-label' },
  { name: 'StatTile Unavailable', id: 'display-stattile--unavailable' },
  { name: 'StatTile RealZero', id: 'display-stattile--real-zero' },
  { name: 'StatTile InAGrid', id: 'display-stattile--in-a-grid' },
  { name: 'TrendChart', id: 'display-trendchart--default' },
  { name: 'TrendChart WithBackgroundBars', id: 'display-trendchart--with-background-bars' },
  { name: 'TrendChart Empty', id: 'display-trendchart--empty' },
  { name: 'TrendChart WithReferences', id: 'display-trendchart--with-references' },
  {
    name: 'TrendChart WithReferencesAndBackground',
    id: 'display-trendchart--with-references-and-background',
  },
  { name: 'TrendChart NarrowRange', id: 'display-trendchart--narrow-range' },
  { name: 'Sparkbars', id: 'display-sparkbars--default' },
  { name: 'Sparkbars AllZero', id: 'display-sparkbars--all-zero' },
  { name: 'Sparkbars InATableRow', id: 'display-sparkbars--in-a-table-row' },
  { name: 'Sparkline', id: 'display-sparkline--default' },
  { name: 'Sparkline Shapes', id: 'display-sparkline--shapes' },
  { name: 'Sparkline InATableRow', id: 'display-sparkline--in-a-table-row' },
  { name: 'Sparkline CurrentColor', id: 'display-sparkline--current-color' },
  { name: 'Badge Squeezed', id: 'display-badge--squeezed' },
  { name: 'FilterChip Default', id: 'display-filterchip--default' },
  { name: 'FilterChip Selected', id: 'display-filterchip--selected' },
  { name: 'FilterChip Group', id: 'display-filterchip--group' },
  { name: 'ChartLegend', id: 'display-chartlegend--default' },
  { name: 'ChartLegend LongLabel', id: 'display-chartlegend--long-label' },
  { name: 'TrendChart LongLabel', id: 'display-trendchart--long-label' },
  { name: 'InlineStackedBar', id: 'display-inlinestackedbar--default' },
  { name: 'InlineStackedBar WithoutLabel', id: 'display-inlinestackedbar--without-label' },
  { name: 'InlineStackedBar Empty', id: 'display-inlinestackedbar--empty' },
  {
    name: 'InlineStackedBar SameSeriesAcrossRows',
    id: 'display-inlinestackedbar--same-series-across-rows',
  },
  { name: 'Card Compact', id: 'display-card--compact' },
  { name: 'Button CoarsePointer', id: 'inputs-button--coarse-pointer' },
  { name: 'Button ExtraSmall', id: 'inputs-button--extra-small' },
  { name: 'ListRow', id: 'display-listrow--default' },
  { name: 'ListRow Interactive', id: 'display-listrow--interactive' },
  { name: 'ListRow CurrentRow', id: 'display-listrow--current-row' },
  { name: 'ListRow SettingsRows', id: 'display-listrow--settings-rows' },
  { name: 'ListRow ChipPopoverListClosed', id: 'display-listrow--chip-popover-list-closed' },
  // #191: LiveFeed and FeedEventRow, run in the light theme below too.
  { name: 'LiveFeed', id: 'display-livefeed--default' },
  { name: 'LiveFeed Streaming', id: 'display-livefeed--streaming' },
  { name: 'LiveFeed Touch', id: 'display-livefeed--touch' },
  { name: 'LiveFeed ShortContent', id: 'display-livefeed--short-content' },
  { name: 'FeedEventRow', id: 'display-feedeventrow--default' },
  { name: 'FeedEventRow Touch', id: 'display-feedeventrow--touch' },
  { name: 'FeedEventRow Interactive', id: 'display-feedeventrow--interactive' },
  { name: 'FeedEventRow EventsPanel', id: 'display-feedeventrow--events-panel' },
  // #649: new primitives and variants, in both themes.
  { name: 'ThemeToggle', id: 'inputs-themetoggle--default' },
  { name: 'ThemeToggle States', id: 'inputs-themetoggle--states' },
  { name: 'ChoiceCard', id: 'inputs-choicecard--default' },
  { name: 'ChoiceCard BesidePrimaryButton', id: 'inputs-choicecard--beside-primary-button' },
  { name: 'EmptyPanel Panel', id: 'layout-emptypanel--panel' },
  { name: 'EmptyPanel Compact', id: 'layout-emptypanel--compact' },
  { name: 'Badge Subtle', id: 'display-badge--subtle' },
  { name: 'Badge LinksAndButtons', id: 'display-badge--links-and-buttons' },
  { name: 'DataTable RightAligned', id: 'data-datatable--right-aligned' },
  { name: 'DataTable PinnedInCard', id: 'data-datatable--pinned-in-card' },
  { name: 'Toggle OnState', id: 'inputs-toggle--on-state' },
  { name: 'CarsickYakTheme TintsLight', id: 'foundation-carsickyaktheme--tints-light' },
  { name: 'CarsickYakTheme TintsDark', id: 'foundation-carsickyaktheme--tints-dark' },

  // The app-built components, in both themes. Their results and dialogs are swept further down.
  { name: 'ToggleGroup AlwaysOneSelected', id: 'inputs-togglegroup--always-one-selected' },
  { name: 'ToggleGroup WithTooltips', id: 'inputs-togglegroup--with-tooltips' },
  { name: 'CopyButton', id: 'inputs-copybutton--default' },
  { name: 'CopyButton Variants', id: 'inputs-copybutton--variants' },
  { name: 'CopyButton IconOnly', id: 'inputs-copybutton--icon-only' },
  { name: 'CopyButton InLayouts', id: 'inputs-copybutton--in-layouts' },
  { name: 'Progress Tones', id: 'feedback-progress--tones' },
  { name: 'ConfirmDialog', id: 'dialogs-confirmdialog--default' },
  { name: 'ConfirmDialog Destructive', id: 'dialogs-confirmdialog--destructive' },
  { name: 'ConfirmDialog Pending', id: 'dialogs-confirmdialog--pending' },
  { name: 'ConfirmDialog StaysOpenOnFailure', id: 'dialogs-confirmdialog--stays-open-on-failure' },
  { name: 'ConfirmDialog Queue', id: 'dialogs-confirmdialog--queue' },
  // An aside may not take a dialog role, so the panel renders a div with one.
  { name: 'ChatPanel AsDialog', id: 'overlays-chatpanel--as-dialog' },
  { name: 'DatePicker DefaultMonth', id: 'inputs-datepicker--default-month' },
  { name: 'CalendarEventChip LockedLabel', id: 'data-calendareventchip--locked-label' },
  { name: 'Sidebar WithActiveItem', id: 'layout-sidebar--with-active-item' },
]

// Framer-motion reveals (ScrollReveal, StaggerReveal) fade opacity 0 -> 1 even under reduced
// motion, and under CPU load axe can sample a blended mid-fade color (#302). Wait for the real
// end state: no running animations and every element framer wrote an inline opacity on at 1.
// Scroll to the end first so a whileInView reveal (ScrollReveal sits 100vh down) actually plays
// and axe checks its final rendering rather than an unrevealed opacity-0 section.
async function waitForRevealSettled(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForFunction(
    () =>
      document.getAnimations().every((a) => a.playState !== 'running') &&
      [...document.querySelectorAll<HTMLElement>('#storybook-root [style*="opacity"]')].every(
        (el) => getComputedStyle(el).opacity === '1',
      ),
    undefined,
    { timeout: 15_000 },
  )
}

for (const { name, id } of stories) {
  test(`${name} has no axe violations`, async ({ page }) => {
    await openStory(page, id)
    if (id.startsWith('motion-')) await waitForRevealSettled(page)

    const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

    expect(results.violations).toEqual([])
  })
}

// The filled success badge pairs --success with --success-foreground; the loop above runs the
// dark theme only, so pin the same pair in the light theme too.
test('Badge Success (light) has no axe violations', async ({ page }) => {
  await openStory(page, 'display-badge--success', { background: 'ffffff' })
  // Assert the theme actually applied before trusting the result.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(false)

  const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

  expect(results.violations).toEqual([])
})

// Light-theme sweep. #153: tone colours used as TEXT (success / warning) failed contrast in the
// light theme, and the loop above runs dark only. The list holds those tone-text stories plus
// stories whose light colours differ from dark by construction (calendar, DataTable pinned /
// empty states, ...); each entry's own comment says why it is here.
const lightToneStories = [
  // The end-time error message and invalid input, light theme.
  { name: 'TaskTimeFields EndError', id: 'inputs-tasktimefields--end-time-error' },
  // #649: new primitives and variants, in both themes.
  { name: 'ThemeToggle', id: 'inputs-themetoggle--default' },
  { name: 'ThemeToggle States', id: 'inputs-themetoggle--states' },
  { name: 'ChoiceCard', id: 'inputs-choicecard--default' },
  { name: 'ChoiceCard BesidePrimaryButton', id: 'inputs-choicecard--beside-primary-button' },
  { name: 'EmptyPanel Panel', id: 'layout-emptypanel--panel' },
  { name: 'EmptyPanel Compact', id: 'layout-emptypanel--compact' },
  { name: 'Badge Subtle', id: 'display-badge--subtle' },
  { name: 'Badge LinksAndButtons', id: 'display-badge--links-and-buttons' },
  { name: 'DataTable RightAligned', id: 'data-datatable--right-aligned' },
  { name: 'DataTable PinnedInCard', id: 'data-datatable--pinned-in-card' },
  { name: 'Toggle OnState', id: 'inputs-toggle--on-state' },
  { name: 'CarsickYakTheme TintsLight', id: 'foundation-carsickyaktheme--tints-light' },
  { name: 'CarsickYakTheme TintsDark', id: 'foundation-carsickyaktheme--tints-dark' },
  // #249: compact size in a phone column.
  { name: 'TimeInput Compact', id: 'ui-timeinput--compact' },
  { name: 'MiniMonth', id: 'inputs-minimonth--default' },
  { name: 'MiniMonth SelectHeader', id: 'inputs-minimonthselectheader--select-header' },
  { name: 'MiniMonth Touch', id: 'inputs-minimonthselectheader--touch' },
  { name: 'MiniMonth CustomHeader', id: 'inputs-minimonthselectheader--custom-header' },
  { name: 'CalendarViewSwitcher', id: 'inputs-calendarviewswitcher--default' },
  { name: 'MonthCalendarView', id: 'data-monthcalendarview--default' },
  { name: 'MonthCalendarView WithSelection', id: 'data-monthcalendarview--with-selection' },
  // #277: per-event colorHex pills.
  { name: 'MonthCalendarView CustomColors', id: 'data-monthcalendarview--custom-colors' },
  { name: 'DataTable PinnedFirstColumn', id: 'data-datatable--pinned-first-column' },
  { name: 'DataTable EmptyWide', id: 'data-datatable--empty-wide' },
  { name: 'DataTable EmptyWideUnpinned', id: 'data-datatable--empty-wide-unpinned' },
  { name: 'Alert AllVariants', id: 'feedback-alert--all-variants' },
  { name: 'Alert DestructiveWithLink', id: 'feedback-alert--destructive-with-link' },
  { name: 'FormField WithError', id: 'form-formfield--with-error' },
  { name: 'AgentNodeCard AllStates', id: 'display-agentnodecard--all-states' },
  // #275: resting lock (locked chip without onToggleLock).
  {
    name: 'CalendarEventChip LockedNoLockToggle',
    id: 'data-calendareventchip--locked-no-lock-toggle',
  },
  { name: 'StatTile', id: 'display-stattile--default' },
  { name: 'StatTile Worse', id: 'display-stattile--worse' },
  { name: 'StatTile InAGrid', id: 'display-stattile--in-a-grid' },
  // Target lines, bands and sparklines, light theme.
  { name: 'TrendChart WithReferences', id: 'display-trendchart--with-references' },
  {
    name: 'TrendChart WithReferencesAndBackground',
    id: 'display-trendchart--with-references-and-background',
  },
  { name: 'Sparkline', id: 'display-sparkline--default' },
  { name: 'Sparkline Shapes', id: 'display-sparkline--shapes' },
  { name: 'Sparkline InATableRow', id: 'display-sparkline--in-a-table-row' },
  { name: 'Sparkline CurrentColor', id: 'display-sparkline--current-color' },
  { name: 'TrendChart NarrowRange', id: 'display-trendchart--narrow-range' },
  // #138: in-row pieces (muted meta text, xs buttons) pinned in the light theme too.
  { name: 'Card Compact', id: 'display-card--compact' },
  { name: 'Button CoarsePointer', id: 'inputs-button--coarse-pointer' },
  { name: 'Button ExtraSmall', id: 'inputs-button--extra-small' },
  { name: 'ListRow', id: 'display-listrow--default' },
  { name: 'ListRow Interactive', id: 'display-listrow--interactive' },
  { name: 'ListRow CurrentRow', id: 'display-listrow--current-row' },
  { name: 'ListRow SettingsRows', id: 'display-listrow--settings-rows' },
  { name: 'FilterChip Default', id: 'display-filterchip--default' },
  { name: 'FilterChip Selected', id: 'display-filterchip--selected' },
  { name: 'FilterChip Group', id: 'display-filterchip--group' },
  { name: 'ChartLegend', id: 'display-chartlegend--default' },
  { name: 'ChartLegend LongLabel', id: 'display-chartlegend--long-label' },
  { name: 'TrendChart LongLabel', id: 'display-trendchart--long-label' },
  { name: 'Badge Squeezed', id: 'display-badge--squeezed' },
  // #191: LiveFeed and FeedEventRow, pinned in the light theme too.
  { name: 'LiveFeed', id: 'display-livefeed--default' },
  { name: 'LiveFeed Streaming', id: 'display-livefeed--streaming' },
  { name: 'LiveFeed Touch', id: 'display-livefeed--touch' },
  { name: 'LiveFeed ShortContent', id: 'display-livefeed--short-content' },
  { name: 'FeedEventRow', id: 'display-feedeventrow--default' },
  { name: 'FeedEventRow Touch', id: 'display-feedeventrow--touch' },
  { name: 'FeedEventRow Interactive', id: 'display-feedeventrow--interactive' },
  { name: 'FeedEventRow EventsPanel', id: 'display-feedeventrow--events-panel' },
  // #252: sticky bottom action bar, light theme (the first list covers dark).
  { name: 'StickyActionBar LongForm', id: 'layout-stickyactionbar--long-form' },
  { name: 'StickyActionBar InnerScroll', id: 'layout-stickyactionbar--inner-scroll' },
  { name: 'StickyActionBar InnerScrollTouch', id: 'layout-stickyactionbar--inner-scroll-touch' },
  { name: 'StickyActionBar ManyActions', id: 'layout-stickyactionbar--many-actions' },
  // ui-2: TokenChip & ActionConfirmCard tone text contrast pinned in the light theme.
  { name: 'TokenChip Normal', id: 'ui-tokenchip--normal' },
  { name: 'TokenChip Low', id: 'ui-tokenchip--low' },
  { name: 'TokenChip Zero', id: 'ui-tokenchip--zero' },
  { name: 'ActionConfirmCard Pending', id: 'ui-actionconfirmcard--pending' },
  { name: 'ActionConfirmCard Goal', id: 'ui-actionconfirmcard--goal' },
  { name: 'ActionConfirmCard Event', id: 'ui-actionconfirmcard--event' },
  // #268: dense week and day, light theme (the loop above covers dark).
  { name: 'WeekCalendarView DenseWeek', id: 'data-weekcalendarview--dense-week' },
  { name: 'WeekCalendarView DenseDay', id: 'data-weekcalendarview--dense-day' },
  // #436: a selected overlay chip at the view's right edge.
  {
    name: 'WeekCalendarView DenseDaySelected',
    id: 'data-weekcalendarview--dense-day-selected',
  },
  // #436: selected chips ending where the grid ends, one also at the right edge.
  {
    name: 'WeekCalendarView DenseDaySelectedAtEnd',
    id: 'data-weekcalendarview--dense-day-selected-at-end',
  },
  // #277: per-event colorHex chips, light theme.
  { name: 'WeekCalendarView CustomColors', id: 'data-weekcalendarview--custom-colors' },
  // #269: events outside the hour window, light theme.
  {
    name: 'WeekCalendarView OutsideHourWindow',
    id: 'data-weekcalendarview--outside-hour-window',
  },
  // #338: a fixed hour window with clipped chips, light theme.
  { name: 'WeekCalendarView FixedWindow', id: 'data-weekcalendarview--fixed-window' },
  // #371: "N while asleep" markers, light theme.
  {
    name: 'WeekCalendarView FixedWindowSleepEvents',
    id: 'data-weekcalendarview--fixed-window-sleep-events',
  },
  // #287: same-colour nested overlays, light theme.
  { name: 'WeekCalendarView NestedOverlay', id: 'data-weekcalendarview--nested-overlay' },
  // #362: a same-start pair cascaded in a phone-width column, light theme.
  { name: 'WeekCalendarView NarrowOverlap', id: 'data-weekcalendarview--narrow-overlap' },
  // #367: three and four same-start events in a 640px grid, light theme.
  {
    name: 'WeekCalendarView NarrowOverlapGroups',
    id: 'data-weekcalendarview--narrow-overlap-groups',
  },
  // #297: titles, locks and colour blocks at narrow widths, light theme.
  { name: 'CalendarEventChip NarrowTitles', id: 'data-calendareventchip--narrow-titles' },
  // #335: a 7-day week starting on its anchor date, light theme.
  { name: 'WeekCalendarView WeekAlignDate', id: 'data-weekcalendarview--week-align-date' },
  // #339: one widened day column, light theme.
  { name: 'WeekCalendarView ExpandedDate', id: 'data-weekcalendarview--expanded-date' },
  // #389: a recurring Fri -> Mon series' continuation on the days before its next Friday (#382).
  {
    name: 'WeekCalendarView RecurringOvernightFromPreviousWeek',
    id: 'data-weekcalendarview--recurring-overnight-from-previous-week',
  },
  // #381: the middle-day continuation strip, light theme.
  {
    name: 'WeekCalendarView MultiDayContinuation',
    id: 'data-weekcalendarview--multi-day-continuation',
  },
  // #425: the first-day strip, light theme.
  {
    name: 'WeekCalendarView MultiDayFromMidnight',
    id: 'data-weekcalendarview--multi-day-from-midnight',
  },
  // #430: five middle days on one day column, one "5 events continue" strip.
  {
    name: 'WeekCalendarView MultiDayContinuationMany',
    id: 'data-weekcalendarview--multi-day-continuation-many',
  },
  // #430: summary strips on five day columns, two showing a selected event's ring.
  {
    name: 'WeekCalendarView MultiDayContinuationManyDays',
    id: 'data-weekcalendarview--multi-day-continuation-many-days',
  },
  // #337: one-line chips give the title its room before the time, light theme.
  { name: 'CalendarEventChip TitleFirst', id: 'data-calendareventchip--title-first' },
  { name: 'CalendarEventChip ShortStreak', id: 'data-calendareventchip--short-streak' },
  {
    name: 'CalendarEventChip LongDescriptionReadOnly',
    id: 'data-calendareventchip--long-description-read-only',
  },
  { name: 'WeekCalendarView LargeHourHeight', id: 'data-weekcalendarview--large-hour-height' },
  { name: 'WeekCalendarView ChipHeights', id: 'data-weekcalendarview--chip-heights' },
  { name: 'WeekCalendarView Subtitles', id: 'data-weekcalendarview--subtitles' },
  // #245: the bottom-nav shell at 1280px, light theme.
  { name: 'AppShell WithBottomNav', id: 'layout-appshell--with-bottom-nav' },
  // #568: overflowing static content in the shell's main (focusable scroll region).
  { name: 'AppShell StaticOverflow', id: 'layout-appshell--static-overflow' },
  // #251: the FAB lifted above a sticky bottom bar, light theme.
  { name: 'ChatFab ClearOfStickyBar', id: 'overlays-chatfab--clear-of-sticky-bar' },
  { name: 'ChatFab LiftedBelowMd', id: 'overlays-chatfab--lifted-below-md' },
  { name: 'WeekCalendarView ThreeDayPhone', id: 'data-weekcalendarview--three-day-phone' },
  {
    name: 'WeekCalendarView ThreeDayPhoneFixed',
    id: 'data-weekcalendarview--three-day-phone-fixed',
  },
  // #179: the remaining WeekCalendarView stories, light theme.
  {
    name: 'WeekCalendarView AllDay',
    id: 'data-weekcalendarview--all-day',
  },
  {
    name: 'WeekCalendarView AllDayClickable',
    id: 'data-weekcalendarview--all-day-clickable',
  },
  {
    name: 'WeekCalendarView AllDayLongLocked',
    id: 'data-weekcalendarview--all-day-long-locked',
  },
  {
    name: 'WeekCalendarView AllDayLongLockedClickable',
    id: 'data-weekcalendarview--all-day-long-locked-clickable',
  },
  {
    name: 'WeekCalendarView AllHoursToggle',
    id: 'data-weekcalendarview--all-hours-toggle',
  },
  {
    name: 'WeekCalendarView CreateEventPopoverActivityPickerNoNewActivity',
    id: 'data-weekcalendarview--create-event-popover-activity-picker-no-new-activity',
  },
  {
    name: 'WeekCalendarView CustomDisplay',
    id: 'data-weekcalendarview--custom-display',
  },
  {
    name: 'WeekCalendarView HoverShrinkCreate',
    id: 'data-weekcalendarview--hover-shrink-create',
  },
  {
    name: 'WeekCalendarView Interactive',
    id: 'data-weekcalendarview--interactive',
  },
  {
    name: 'WeekCalendarView Overlapping',
    id: 'data-weekcalendarview--overlapping',
  },
  {
    name: 'WeekCalendarView PerDayWindowsFullDay',
    id: 'data-weekcalendarview--per-day-windows-full-day',
  },
  {
    name: 'WeekCalendarView SleepMode',
    id: 'data-weekcalendarview--sleep-mode',
  },
  {
    name: 'WeekCalendarView Use24h',
    id: 'data-weekcalendarview--use-24-h',
  },
  // #604: the WeekCalendarView stories that only had a dark entry.
  {
    name: 'WeekCalendarView CreateEventPopover',
    id: 'data-weekcalendarview--create-event-popover',
  },
  {
    name: 'WeekCalendarView CreateEventPopoverActivityPicker',
    id: 'data-weekcalendarview--create-event-popover-activity-picker',
  },
  { name: 'WeekCalendarView DayView', id: 'data-weekcalendarview--day-view' },
  { name: 'WeekCalendarView DuplicateAction', id: 'data-weekcalendarview--duplicate-action' },
  { name: 'WeekCalendarView EditAndDelete', id: 'data-weekcalendarview--edit-and-delete' },
  { name: 'WeekCalendarView FourDayView', id: 'data-weekcalendarview--four-day-view' },
  { name: 'WeekCalendarView PerDayWindows', id: 'data-weekcalendarview--per-day-windows' },
  { name: 'WeekCalendarView PhoneWidth', id: 'data-weekcalendarview--phone-width' },
  { name: 'WeekCalendarView QuickActions', id: 'data-weekcalendarview--quick-actions' },
  { name: 'WeekCalendarView ResyncToken', id: 'data-weekcalendarview--resync-token' },
  { name: 'WeekCalendarView Selection', id: 'data-weekcalendarview--selection' },
  { name: 'WeekCalendarView TouchSwipe', id: 'data-weekcalendarview--touch-swipe' },
  // #649: stories whose light text colours moved onto semantic tokens; dark entries above.
  { name: 'ErrorPage', id: 'feedback-errorboundary--not-found' },
  { name: 'PointBadge', id: 'gamification-xpbar--points' },
  { name: 'LeaderboardTable', id: 'gamification-leaderboard--table' },
  { name: 'StreakBadge', id: 'display-streakbadge--short' },
  // The app-built components, in both themes. Their results and dialogs are swept further down.
  { name: 'ToggleGroup AlwaysOneSelected', id: 'inputs-togglegroup--always-one-selected' },
  { name: 'ToggleGroup WithTooltips', id: 'inputs-togglegroup--with-tooltips' },
  { name: 'CopyButton', id: 'inputs-copybutton--default' },
  { name: 'CopyButton Variants', id: 'inputs-copybutton--variants' },
  { name: 'CopyButton IconOnly', id: 'inputs-copybutton--icon-only' },
  { name: 'CopyButton InLayouts', id: 'inputs-copybutton--in-layouts' },
  { name: 'Progress Tones', id: 'feedback-progress--tones' },
  { name: 'ConfirmDialog', id: 'dialogs-confirmdialog--default' },
  { name: 'ConfirmDialog Destructive', id: 'dialogs-confirmdialog--destructive' },
  { name: 'ConfirmDialog Pending', id: 'dialogs-confirmdialog--pending' },
  { name: 'ConfirmDialog StaysOpenOnFailure', id: 'dialogs-confirmdialog--stays-open-on-failure' },
  { name: 'ConfirmDialog Queue', id: 'dialogs-confirmdialog--queue' },
  // An aside may not take a dialog role, so the panel renders a div with one.
  { name: 'ChatPanel AsDialog', id: 'overlays-chatpanel--as-dialog' },
  { name: 'DatePicker DefaultMonth', id: 'inputs-datepicker--default-month' },
  { name: 'CalendarEventChip LockedLabel', id: 'data-calendareventchip--locked-label' },
  { name: 'Sidebar WithActiveItem', id: 'layout-sidebar--with-active-item' },
]

for (const { name, id } of lightToneStories) {
  test(`${name} (light) has no axe violations`, async ({ page }) => {
    await openStory(page, id, { background: 'ffffff' })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(false)

    const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

    expect(results.violations).toEqual([])
  })
}

// #202: axe can sample a popover mid-way through Radix's open animation and report blended
// colours. Wait until the popover is open and every animation on it, or inside it, has finished.
async function waitForPopoverSettled(page: Page, selector: string): Promise<void> {
  const popover = page.locator(selector).first()
  await expect(popover).toHaveAttribute('data-state', 'open')
  // Radix holds inline `animation: none` until the popper is positioned, so an animation list
  // read before then is empty and the wait would end early.
  await expect
    .poll(() => popover.evaluate((el) => (el as HTMLElement).style.animation))
    .not.toBe('none')
  await popover.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => a))),
  )
}

// #289: at phone width narrow chips are text-less colour blocks (name kept, text clipped); the
// loops above run at 1280px, where none is, so sweep the dense stories at 390px in both themes.
const narrowChipStories = [
  { name: 'WeekCalendarView DenseWeek', id: 'data-weekcalendarview--dense-week' },
  { name: 'WeekCalendarView NestedOverlay', id: 'data-weekcalendarview--nested-overlay' },
  // #339: the other columns held at their 40px floor.
  { name: 'WeekCalendarView ExpandedDate', id: 'data-weekcalendarview--expanded-date' },
  // #381: the middle-day strip in a phone-width day column.
  {
    name: 'WeekCalendarView MultiDayContinuation',
    id: 'data-weekcalendarview--multi-day-continuation',
  },
  // #441: a ~43px day column's two and three middle days as summaries, lone strips beside.
  {
    name: 'WeekCalendarView MultiDayContinuationNarrow',
    id: 'data-weekcalendarview--multi-day-continuation-narrow',
  },
  // #430: five middle days on one day column, one "5 events continue" strip.
  {
    name: 'WeekCalendarView MultiDayContinuationMany',
    id: 'data-weekcalendarview--multi-day-continuation-many',
  },
  // #430: summary strips on five day columns, two showing a selected event's ring.
  {
    name: 'WeekCalendarView MultiDayContinuationManyDays',
    id: 'data-weekcalendarview--multi-day-continuation-many-days',
  },
]
test.describe('390px', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const { name, id } of narrowChipStories) {
    for (const { theme, hex, isDark } of [
      { theme: 'dark', hex: '09090b', isDark: true },
      { theme: 'light', hex: 'ffffff', isDark: false },
    ]) {
      test(`${name} at 390px (${theme}) has no axe violations`, async ({ page }) => {
        await openStory(page, id, { background: hex })
        await expect
          .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
          .toBe(isDark)

        const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

        expect(results.violations).toEqual([])
      })
    }
  }
})

// #245: the bottom tab bar only shows below md, so the loops above (1280px) never see it; sweep
// it at 390px in both themes.
const bottomNavStories = [
  { name: 'BottomNav', id: 'layout-bottomnav--default' },
  { name: 'AppShell WithBottomNav', id: 'layout-appshell--with-bottom-nav' },
]
test.describe('390px bottom nav', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const { name, id } of bottomNavStories) {
    for (const { theme, hex, isDark } of [
      { theme: 'dark', hex: '09090b', isDark: true },
      { theme: 'light', hex: 'ffffff', isDark: false },
    ]) {
      test(`${name} at 390px (${theme}) has no axe violations`, async ({ page }) => {
        await openStory(page, id, { background: hex })
        await expect
          .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
          .toBe(isDark)
        // The bar must be in the scan, or the guard is vacuous.
        await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()

        const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

        expect(results.violations).toEqual([])
      })
    }
  }
})

// The phone menu only exists below md, so the loops above (1280px) never see it. Sweep the closed
// header, and the open menu, which is portaled outside #storybook-root, at 390px in both themes.
const mobileNavStories = [
  { name: 'MobileNav', id: 'navigation-mobilenav--default', scope: '#storybook-root' },
  { name: 'MobileNav Open', id: 'navigation-mobilenav--open', scope: '[role="dialog"]' },
  { name: 'MobileNav LongList', id: 'navigation-mobilenav--long-list', scope: '[role="dialog"]' },
  {
    name: 'MobileNav BrandAndActions',
    id: 'navigation-mobilenav--brand-and-actions',
    scope: '#storybook-root',
  },
  {
    name: 'MobileNav BrandAndActionsOpen',
    id: 'navigation-mobilenav--brand-and-actions-open',
    scope: '[role="dialog"]',
  },
  {
    name: 'MobileNav StayingItems',
    id: 'navigation-mobilenav--staying-items',
    scope: '#storybook-root',
  },
  {
    name: 'MobileNav StayingItemsOpen',
    id: 'navigation-mobilenav--staying-items-open',
    scope: '[role="dialog"]',
  },
]
const mobileNavThemes = [
  { theme: 'dark', hex: '09090b', isDark: true, carsickyak: false },
  { theme: 'light', hex: 'ffffff', isDark: false, carsickyak: false },
  { theme: 'carsickyak dark', hex: '09090b', isDark: true, carsickyak: true },
  { theme: 'carsickyak light', hex: 'ffffff', isDark: false, carsickyak: true },
]
test.describe('390px mobile nav', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const { name, id, scope } of mobileNavStories) {
    for (const { theme, hex, isDark, carsickyak } of mobileNavThemes) {
      test(`${name} at 390px (${theme}) has no axe violations`, async ({ page }) => {
        await openStory(page, id, { background: hex })
        await expect
          .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
          .toBe(isDark)
        if (carsickyak) {
          await page.addStyleTag({ path: 'src/styles/themes/carsickyak.css' })
          await page.evaluate(() => document.documentElement.classList.add('theme-carsickyak'))
        }
        // The button or the menu must be in the scan, or the guard is vacuous.
        await expect(
          page.locator(scope).getByRole('button', { name: /^(Open|Close) menu$/ }),
        ).toBeVisible()

        const results = await new AxeBuilder({ page }).include(scope).analyze()

        expect(results.violations).toEqual([])
      })
    }
  }
})

// #185: the event popover opens portaled outside #storybook-root and its dialog had no accessible
// name (axe aria-dialog-name). The loops above never open it, so open it and sweep the dialog in
// both themes (dark 09090b, light ffffff).
const openPopoverStories = [
  { name: 'CalendarEventChip', id: 'data-calendareventchip--default' },
  { name: 'WeekCalendarView', id: 'data-weekcalendarview--default' },
  // #344: the popover's streak line.
  { name: 'CalendarEventChip ShortStreak', id: 'data-calendareventchip--short-streak' },
  {
    name: 'CalendarEventChip LongDescriptionReadOnly',
    id: 'data-calendareventchip--long-description-read-only',
  },
]
const popoverThemes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
]

// The create popover opens on mount in this story (createRequest set in an effect).
for (const { theme, hex, isDark } of popoverThemes) {
  test(`WeekCalendarView open create popover (${theme}) has no axe violations`, async ({
    page,
  }) => {
    await openStory(page, 'data-weekcalendarview--create-request-reopen', { background: hex })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(isDark)
    await page.waitForSelector('[role="dialog"]', { timeout: 15_000 })
    await waitForPopoverSettled(page, '[role="dialog"]')

    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()

    expect(results.violations).toEqual([])
  })
}

// The loop above runs dark only; the overnight continuation chip's white text must also hold AA
// on light (#270: it was dimmed with opacity-70).
test('WeekCalendarView OvernightLocalVsUtc (light) has no axe violations', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--overnight-local-vs-utc', { background: 'ffffff' })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(false)
  // Both halves of the split overnight event must be in the scan, or the guard is vacuous.
  await expect(page.getByRole('button', { name: /Real local overnight/ })).toHaveCount(2)

  const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

  expect(results.violations).toEqual([])
})

for (const { name, id } of openPopoverStories) {
  for (const { theme, hex, isDark } of popoverThemes) {
    test(`${name} open event popover (${theme}) has no axe violations`, async ({ page }) => {
      await openStory(page, id, { background: hex })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)

      await page.locator('#storybook-root button[aria-haspopup="dialog"]').first().click()
      await page.waitForSelector('[role="dialog"]', { timeout: 15_000 })
      await waitForPopoverSettled(page, '[role="dialog"]')

      const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()

      expect(results.violations).toEqual([])
    })
  }
}

// The footer stories open from a trigger, which the loops above never press: sweep each open panel
// at phone width, where the footer stacks, in both themes.
for (const { theme, hex, isDark } of popoverThemes) {
  for (const { name, id, trigger, role } of [
    {
      name: 'Dialog',
      id: 'overlays-dialog--default',
      trigger: 'Open default dialog',
      role: 'dialog',
    },
    {
      name: 'AlertDialog',
      id: 'overlays-alertdialog--default',
      trigger: 'Delete account',
      role: 'alertdialog',
    },
    { name: 'Sheet', id: 'overlays-sheet--default', trigger: 'Open right sheet', role: 'dialog' },
  ]) {
    test(`${name} open at 390px (${theme}) has no axe violations`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openStory(page, id, { background: hex })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      await page.getByRole('button', { name: trigger }).click()
      await expect(page.getByRole(role as 'dialog' | 'alertdialog')).toBeVisible()

      const results = await new AxeBuilder({ page }).include(`[role="${role}"]`).analyze()

      expect(results.violations).toEqual([])
    })
  }
}

// #138: the chip -> popover list renders its rows in a portal outside #storybook-root, so scan
// the popper wrapper too, in both themes.
for (const { theme, hex, isDark } of popoverThemes) {
  test(`ListRow ChipPopoverListOpen (${theme}) has no axe violations`, async ({ page }) => {
    await openStory(page, 'display-listrow--chip-popover-list-open', { background: hex })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(isDark)
    await expect(page.getByRole('list', { name: 'Agents needing you' })).toBeVisible()
    await waitForPopoverSettled(page, '[data-radix-popper-content-wrapper] > [data-state]')

    const results = await new AxeBuilder({ page })
      .include('#storybook-root')
      .include('[data-radix-popper-content-wrapper]')
      .analyze()

    expect(results.violations).toEqual([])
  })
}

// #191: the "Back to live" pill only renders after the viewer scrolls up, which the loops above
// never do — scroll the log up and sweep the pill in both themes.
for (const { theme, hex, isDark } of popoverThemes) {
  test(`LiveFeed Back to live pill (${theme}) has no axe violations`, async ({ page }) => {
    await openStory(page, 'display-livefeed--touch', { background: hex })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(isDark)
    const log = page.getByRole('log', { name: 'Chat' })
    const box = (await log.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, -400)
    await expect(page.getByRole('button', { name: 'Back to live' })).toBeVisible()

    const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()

    expect(results.violations).toEqual([])
  })
}

// company-ops#34: FeedbackWidget renders its form in a portaled dialog outside #storybook-root
// (and the error state only after a failed submit), so open it and sweep the dialog in both themes.
const feedbackStories = [
  { name: 'FeedbackWidget Default', id: 'feedback-feedbackwidget--default', needsClick: true },
  { name: 'FeedbackWidget WithScreenshot', id: 'feedback-feedbackwidget--with-screenshot' },
  { name: 'FeedbackWidget SubmitError', id: 'feedback-feedbackwidget--submit-error', alert: true },
]

for (const { name, id, needsClick, alert } of feedbackStories) {
  for (const { theme, hex, isDark } of popoverThemes) {
    test(`${name} dialog (${theme}) has no axe violations`, async ({ page }) => {
      await openStory(page, id, { background: hex })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      if (needsClick) {
        await page.getByRole('button', { name: 'Report', exact: true }).click()
      }
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible({ timeout: 15_000 })
      if (alert) {
        await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 15_000 })
      }
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => a))),
      )

      const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()

      expect(results.violations).toEqual([])
    })
  }
}

// CopyButton shows its result for two seconds after a press, which the loops above never make.
for (const { theme, hex, isDark } of popoverThemes) {
  for (const { result, story } of [
    { result: 'Copied', story: 'variants' },
    { result: 'Copy failed', story: 'variants' },
    { result: 'Copied', story: 'icon-only' },
  ]) {
    test(`CopyButton ${story} showing "${result}" (${theme}) has no axe violations`, async ({
      page,
    }) => {
      await page.addInitScript((ok) => {
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: () => (ok ? Promise.resolve() : Promise.reject(new Error('no'))) },
        })
      }, result === 'Copied')
      // Freeze the reset, so a slow scan cannot outlast the result.
      await page.clock.install()
      await openStory(page, `inputs-copybutton--${story}`, { background: hex })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      await page.locator('#storybook-root button').first().click()
      // The status region is at the end of the body, outside the story root.
      const status = page.getByRole('status').filter({ hasText: result })
      await expect(status).toHaveCount(1)

      const results = await new AxeBuilder({ page })
        .include('#storybook-root')
        .include('body > [role="status"]')
        .analyze()

      expect(results.violations).toEqual([])
    })
  }
}

// ConfirmDialog is portaled outside #storybook-root, and its pending and failed states need a press.
const confirmDialogStories = [
  { story: 'default' },
  { story: 'destructive' },
  { story: 'pending', confirm: 'Disconnect', then: 'Disconnecting…' },
  { story: 'stays-open-on-failure', confirm: 'Remove', then: 'Remove', alert: true },
  { story: 'queue' },
]

for (const { story, confirm, then, alert } of confirmDialogStories) {
  for (const { theme, hex, isDark } of popoverThemes) {
    test(`ConfirmDialog ${story} open (${theme}) has no axe violations`, async ({ page }) => {
      await openStory(page, `dialogs-confirmdialog--${story}`, { background: hex })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      await page.locator('#storybook-root button').first().click()
      const dialog = page.getByRole('alertdialog')
      await expect(dialog).toBeVisible()
      if (confirm) await dialog.getByRole('button', { name: confirm }).click()
      if (alert) await expect(dialog.getByRole('alert')).toBeVisible()
      if (then) await expect(dialog.getByRole('button', { name: then, exact: true })).toBeVisible()
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => a))),
      )

      const results = await new AxeBuilder({ page }).include('[role="alertdialog"]').analyze()

      expect(results.violations).toEqual([])
    })
  }
}
