import { expect, test, type Page } from '@playwright/test';

const mapId = 'bundang-first-village-55a-prototype';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function openVerified55A(page: Page) {
  await page.addInitScript(({ map }) => {
    if (window !== window.parent) return;
    if (!sessionStorage.getItem('bunfirvil:household-verification:v1')) sessionStorage.setItem('bunfirvil:household-verification:v1', JSON.stringify({
      schemaVersion: 1, provider: 'google-apps-script', verifiedAt: Date.now(), role: 'verified', memberCodeRevision: 1, authRevision: 2, scope: 'playground', nickname: '이웃',
    }));
    if (!sessionStorage.getItem('bunfirvil:sale-calculator:v1')) sessionStorage.setItem('bunfirvil:sale-calculator:v1', JSON.stringify({
      schemaVersion: 1, unitType: '55A', priceFloorBand: '5+',
    }));
    localStorage.removeItem(`bunfirvil:review:v1:${map}`);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });
    document.execCommand = () => false;
  }, { map: mapId });
  await page.goto(`./?map=${mapId}&variant=A`);
  await expect(page.locator('#stage-loader')).toHaveClass(/is-hidden/, { timeout: 45_000 });
}

test('공유 정보를 확인하고 수동 복사하며 옵션 없이도 계산할 수 있다', async ({ page }) => {
  test.setTimeout(120_000);
  await openVerified55A(page);
  await expect(page.locator('.option-storage-note')).toContainText('이 브라우저의 같은 평형');
  await page.locator('#share-showcase').click();
  const dialog = page.locator('#share-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('닉네임, 평형과 방향, 선택 옵션, 배치 가구');
  await expect(dialog).toContainText('동·호수와 인증코드는 포함되지 않습니다');
  await expect(dialog).toContainText('암호화되지 않으며');
  await expect(page.locator('#share-link-value')).toHaveValue(/#share=v1\./);
  await page.locator('#share-link-copy').click();
  await expect(page.locator('#share-link-status')).toContainText('직접 복사');
  await expect(page.locator('#share-link-value')).toBeFocused();
  await dialog.getByRole('button', { name: '닫기' }).click();
  await expect(page.locator('#stage-option-count')).toHaveText('0개');
  await page.locator('#open-sale-calculator').click();
  await expect(page.locator('#sale-calculator-dialog')).toBeVisible();
  await page.locator('#sale-calculator-dialog button[value="confirm"]').click();
  await expect(page.locator('#sale-calculator-overlay')).toBeVisible();
  const calculator = page.frameLocator('#sale-calculator-frame');
  await expect(calculator.getByRole('heading', { name: '내 자금 계획' })).toBeVisible();
  await expect(calculator.locator('.restore-card')).toContainText('이 브라우저의 같은 평형');
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('bunfirvil:sale-calculator:v1') || '{}'));
  expect(saved.optionIds).toEqual([]);
  await calculator.locator('#calculator-return-options').click();
  await expect(page.locator('#sale-calculator-overlay')).toBeHidden();
  await expect(page.locator('#open-sale-calculator')).toBeFocused();
});

test.describe('데스크톱 계산기 모달', () => {
  test.use({ viewport: { width: 1440, height: 1000 }, isMobile: false, hasTouch: false });

  test('옵션 화면을 유지하고 다시 열 때 변경한 옵션과 마지막 청약 유형을 사용한다', async ({ page }) => {
    test.setTimeout(120_000);
    await openVerified55A(page);
    const trigger = page.locator('#open-sale-calculator');
    const chooser = page.locator('#sale-calculator-dialog');
    const overlay = page.locator('#sale-calculator-overlay');
    const calculator = page.frameLocator('#sale-calculator-frame');
    const canvas = page.locator('#three-world-canvas');
    const floor = page.locator('input[data-option-id="wide-plank-floor-finish"]');
    const before = new URL(page.url());
    await canvas.evaluate(node => { node.dataset.identityToken = 'retained-3d'; });
    await trigger.click();
    await chooser.locator('button[value="confirm"]').click();
    await expect(calculator.getByRole('heading', { name: '내 자금 계획' })).toBeVisible();
    await expect(calculator.locator('#calculator-plan-main')).toBeChecked();
    await calculator.locator('.plan-switch label').filter({ hasText: '사전청약' }).click();
    await expect(calculator.locator('#calculator-plan-pre')).toBeChecked();
    const originalPrice = await calculator.locator('.hero-total strong').innerText();
    const after = new URL(page.url());
    expect(after.pathname + after.search).toBe(before.pathname + before.search);
    await page.locator('#sale-calculator-close').click();
    await expect(overlay).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(canvas).toHaveAttribute('data-identity-token', 'retained-3d');

    await floor.check({ force: true });
    await expect(page.locator('#stage-option-count')).toHaveText('1개');
    await trigger.click();
    await expect(chooser).toBeHidden();
    await expect(calculator.locator('#calculator-plan-pre')).toBeChecked();
    await expect(calculator.locator('.restore-card')).toContainText('1개 불러옴');
    await expect(calculator.locator('[data-option-tier="option-iii"]')).toContainText('1,820,000원');
    await expect(calculator.locator('.hero-total strong')).not.toHaveText(originalPrice);

    const stage = calculator.locator('.payment-stage[data-payment-stage-due="계약 시"]');
    if (!(await stage.evaluate(node => node.hasAttribute('open')))) await stage.locator('summary').click();
    await stage.locator('[data-payment-guide-target]').click();
    const guide = calculator.locator('#calculator-stage-guide-dialog');
    await expect(guide).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(guide).toBeHidden();
    await expect(overlay).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(overlay).toBeHidden();

    await trigger.click();
    await expect(calculator.getByRole('heading', { name: '내 자금 계획' })).toBeVisible();
    await page.goBack();
    await expect(overlay).toBeHidden();
    await expect(page).toHaveURL(before.href);
    await expect(floor).toBeChecked();
    await expect(canvas).toHaveAttribute('data-identity-token', 'retained-3d');
  });
});

test('WebGL을 사용할 수 없는 경우 레이저 실측 불가를 안내한다', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('bunfirvil:household-verification:v1', JSON.stringify({
      schemaVersion: 1, provider: 'google-apps-script', verifiedAt: Date.now(), role: 'verified', memberCodeRevision: 1, authRevision: 2, scope: 'playground', nickname: '이웃',
    }));
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: unknown[]) {
      if (kind === 'webgl' || kind === 'webgl2' || kind === 'experimental-webgl') return null;
      return original.call(this, kind as '2d', ...args as []);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto(`./?map=${mapId}&variant=A`);
  await expect(page.locator('#world-canvas')).toBeVisible();
  await page.locator('#touch-laser-toggle').click();
  await expect(page.locator('#toast')).toContainText('2D 화면에서는 레이저 실측을 사용할 수 없습니다');
  await expect(page.locator('#inspection-laser-hud')).toBeHidden();
});
