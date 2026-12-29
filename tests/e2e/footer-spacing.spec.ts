import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Dialog, AlertDialog and Sheet footers stack their buttons on a phone and set them in a row from
 * `sm` up; both arrangements keep an 8px gap between the buttons.
 */

const GAP_PX = 8
const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

const FOOTERS = [
  {
    name: 'DialogFooter',
    id: 'overlays-dialog--default',
    trigger: 'Open default dialog',
    role: 'dialog',
    cancel: 'Cancel',
    confirm: 'Save changes',
  },
  {
    name: 'AlertDialogFooter',
    id: 'overlays-alertdialog--default',
    trigger: 'Delete account',
    role: 'alertdialog',
    cancel: 'Cancel',
    confirm: 'Delete account',
  },
  {
    name: 'SheetFooter',
    id: 'overlays-sheet--default',
    trigger: 'Open right sheet',
    role: 'dialog',
    cancel: 'Cancel',
    confirm: 'Save changes',
  },
] as const

type Footer = (typeof FOOTERS)[number]
type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>

async function footerBoxes(page: Page, footer: Footer): Promise<{ cancel: Box; confirm: Box }> {
  await openStory(page, footer.id)
  await page.getByRole('button', { name: footer.trigger }).click()
  const panel = page.getByRole(footer.role)
  const cancel = panel.getByRole('button', { name: footer.cancel, exact: true })
  const confirm = panel.getByRole('button', { name: footer.confirm, exact: true })
  await expect(confirm).toBeVisible()
  return { cancel: (await cancel.boundingBox())!, confirm: (await confirm.boundingBox())! }
}

for (const footer of FOOTERS) {
  test(`${footer.name} stacks its buttons ${GAP_PX}px apart at ${PHONE.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    const { cancel, confirm } = await footerBoxes(page, footer)
    // `flex-col-reverse`: the confirm button sits on top.
    expect(cancel.y - (confirm.y + confirm.height)).toBeCloseTo(GAP_PX, 1)
  })

  test(`${footer.name} keeps a row ${GAP_PX}px apart at ${DESKTOP.width}px`, async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    const { cancel, confirm } = await footerBoxes(page, footer)
    expect(cancel.y).toBeCloseTo(confirm.y, 1)
    expect(confirm.x - (cancel.x + cancel.width)).toBeCloseTo(GAP_PX, 1)
  })
}
