import { resolveProjectUrl } from './base';

const historyKey = 'bunfirvilSaleCalculator';

export const saleCalculatorOverlayMarkup = `
  <dialog id="sale-calculator-overlay" class="sale-calculator-overlay" aria-labelledby="sale-calculator-title">
    <div class="sale-calculator-panel">
      <header class="sale-calculator-header">
        <h2 id="sale-calculator-title">분양가 계산기</h2>
        <button type="button" id="sale-calculator-close" autofocus aria-label="계산기 닫고 옵션으로 돌아가기">× 닫기</button>
      </header>
      <div class="sale-calculator-content">
        <p class="sale-calculator-status" role="status"></p>
      </div>
    </div>
  </dialog>`;

/** Only the dialog owns a history entry. Its frame never replaces the playground. */
export class SaleCalculatorOverlay {
  private frame: HTMLIFrameElement | null = null;
  private timeout = 0;
  private closing = false;
  private readonly closeButton: HTMLButtonElement;
  private readonly status: HTMLElement;

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly opener: HTMLButtonElement,
    private readonly hooks: { pause(): void; resume(): void; forward(): boolean; reselect(): void },
    signal: AbortSignal,
  ) {
    this.closeButton = dialog.querySelector<HTMLButtonElement>('#sale-calculator-close')!;
    this.status = dialog.querySelector<HTMLElement>('.sale-calculator-status')!;
    this.closeButton.addEventListener('click', () => this.requestClose(), { signal });
    dialog.addEventListener('cancel', event => { event.preventDefault(); this.requestClose(); }, { signal });
    window.addEventListener('message', event => {
      if (!this.frame || event.source !== this.frame.contentWindow || event.origin !== location.origin ||
        event.data?.type !== 'bunfirvil:calculator') return;
      switch (event.data.action) {
        case 'ready':
          window.clearTimeout(this.timeout);
          this.dialog.dataset.state = 'ready';
          this.status.textContent = '';
          break;
        case 'error': this.showError(); break;
        case 'close': this.requestClose(); break;
        case 'reselect': this.hooks.reselect(); break;
      }
    }, { signal });
    window.addEventListener('popstate', () => {
      if (history.state?.[historyKey]) {
        if (!this.isOpen && this.hooks.forward()) this.open(false);
      } else if (this.isOpen) this.dismiss();
    }, { signal });
    signal.addEventListener('abort', () => {
      window.clearTimeout(this.timeout);
      this.frame?.remove();
      this.frame = null;
      if (dialog.open) dialog.close();
    }, { once: true });
  }

  get isOpen(): boolean { return this.dialog.open; }

  open(pushEntry = true): void {
    if (this.isOpen) return;
    if (pushEntry) history.pushState({ ...history.state, [historyKey]: true }, '');
    this.closing = false;
    this.dialog.dataset.state = 'loading';
    this.status.textContent = '선택한 옵션으로 계산기를 여는 중입니다…';
    this.dialog.showModal();
    this.hooks.pause();
    const frame = document.createElement('iframe');
    frame.id = 'sale-calculator-frame';
    frame.title = '분양가 계산 결과와 자금 계획';
    frame.src = resolveProjectUrl('calculator/?embed=options');
    frame.addEventListener('error', () => { if (this.frame === frame) this.showError(); }, { once: true });
    this.frame = frame;
    this.timeout = window.setTimeout(() => this.showError(), 25_000);
    this.status.parentElement!.append(frame);
  }

  private showError(): void {
    window.clearTimeout(this.timeout);
    this.dialog.dataset.state = 'error';
    this.status.textContent = '계산기를 불러오지 못했습니다. 닫은 뒤 다시 열어 주세요. 선택한 옵션은 그대로 유지됩니다.';
  }

  private requestClose(): void {
    if (!this.isOpen || this.closing) return;
    if (history.state?.[historyKey]) {
      this.closing = true;
      history.back();
    } else this.dismiss();
  }

  private dismiss(): void {
    window.clearTimeout(this.timeout);
    this.frame?.remove();
    this.frame = null;
    this.dialog.close();
    this.closing = false;
    this.hooks.resume();
    this.opener.focus({ preventScroll: true });
  }
}
