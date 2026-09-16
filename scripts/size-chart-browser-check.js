// Playwright CLI: run-code --filename scripts/size-chart-browser-check.js
// Open a hydrated English PDP first. No cart or backend writes are performed.
async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const results = []
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    const trigger = page.getByRole('button', { name: 'Size Chart', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Size Guide', exact: true })
    await trigger.click()
    await dialog.waitFor({ state: 'visible' })
    await page.waitForFunction(() => {
      const modal = document.querySelector('[role="dialog"]')
      return modal && modal.getAnimations().every(animation => animation.playState !== 'running')
    })
    const close = dialog.getByRole('button', { name: 'Close size chart', exact: true })
    const modalBox = await dialog.boundingBox()
    const closeBox = await close.boundingBox()
    if (!modalBox || !closeBox) throw new Error('Size chart or close button has no visible bounds')
    const top = closeBox.y - modalBox.y
    const right = modalBox.x + modalBox.width - closeBox.x - closeBox.width
    if (top < 8 || top > 24 || right < 8 || right > 24) {
      throw new Error(`${viewport.width}px: close button must be in the top-right corner; top=${top}, right=${right}`)
    }
    await close.click()
    await dialog.waitFor({ state: 'hidden' })
    if (!await trigger.evaluate(element => element === document.activeElement)) {
      throw new Error(`${viewport.width}px: closing must restore focus to Size Chart`)
    }
    await trigger.click()
    await dialog.waitFor({ state: 'visible' })
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    results.push({ viewport, top, right, clickCloses: true, focusRestored: true, escapeCloses: true })
  }
  return results
}
