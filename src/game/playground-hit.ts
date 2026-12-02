// This module is inert until the entry UI has actually rendered. Never pass
// application state (including location.href, selections or profile) into it.
const origin = 'https://is2js.github.io';
const entry = '/naksaeng/bunfirvil/';

function isSnapshot(value: unknown): value is { site: string; total: number } {
  if (!value || typeof value !== 'object') return false;
  const { site, total } = value as Record<string, unknown>;
  return typeof site === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(site)
    && typeof total === 'number' && Number.isSafeInteger(total) && total >= 0;
}

const privateRequest = {
  credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
} as const;

export const playgroundHitHeader = '<a class="playground-hit-badge playground-hit-header" data-hit-badge data-hit-slot hidden><span>HIT</span> <strong></strong></a>';
let display: { total: string; dashboard: string } | null = null;
let operatorMode = false;

/** Presentation only. Changing roles must never trigger or modify an analytics request. */
export function setHitDashboardAccess(isOperator: boolean): void {
  operatorMode = isOperator;
  syncHitSlots();
}

function syncHitSlots(): void {
  if (!display) return;
  const { total, dashboard } = display;
  document.querySelectorAll<HTMLAnchorElement>('[data-hit-badge]').forEach((badge) => {
    const number = badge.querySelector<HTMLElement>('strong');
    if (number) number.textContent = total;
    badge.hidden = false;
    if (operatorMode) {
      const action = 'GoatCounter 대시보드 열기 (새 탭)';
      badge.setAttribute('href', dashboard);
      badge.setAttribute('target', '_blank');
      badge.setAttribute('rel', 'noopener noreferrer');
      badge.setAttribute('referrerpolicy', 'no-referrer');
      badge.setAttribute('title', action);
      badge.setAttribute('aria-label', '누적 방문 ' + total + '회 · ' + action);
    } else {
      for (const name of ['href', 'target', 'rel', 'referrerpolicy', 'title', 'aria-label']) badge.removeAttribute(name);
    }
  });
}

async function displayAndCount(card: HTMLElement): Promise<void> {
  try {
    const response = await fetch(entry + 'hit-counter.json', {
      ...privateRequest, mode: 'same-origin', cache: 'no-cache',
    });
    const snapshot: unknown = response.ok ? await response.json() : null;
    if (!isSnapshot(snapshot)) return;
    display = { total: snapshot.total.toLocaleString('ko-KR'), dashboard: 'https://' + snapshot.site + '.goatcounter.com/' };
    card.hidden = false;
    syncHitSlots();

    const preferences = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (preferences.doNotTrack === '1' || preferences.globalPrivacyControl) return;
    // The fixed pixel needs neither an SDK nor a referrer, title or session id.
    await fetch('https://' + snapshot.site + '.goatcounter.com/count?p=/playground', {
      ...privateRequest, mode: 'cors', cache: 'no-store',
    });
  } catch {
    // Missing configuration, offline use and tracking blockers must not affect play.
  }
}

let scheduled = false;
export function schedulePlaygroundHit(): void {
  if (typeof window === 'undefined' || window.top !== window
    || window.location?.origin !== origin
    || (window.location.pathname !== entry && window.location.pathname !== entry + 'index.html')) return;
  syncHitSlots();
  if (scheduled) return;
  const card = document.querySelector<HTMLElement>('[data-hit-card]');
  if (!card) return;
  scheduled = true; // One document visit; retries, SPA transitions and BFCache restores do not re-count.
  function afterPaint(): void {
    if (document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', afterPaint, { once: true });
      return;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const run = () => {
        if (document.visibilityState === 'hidden') afterPaint();
        else void displayAndCount(card!);
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 2000 });
      else window.setTimeout(run, 200);
    }));
  }
  afterPaint();
}
