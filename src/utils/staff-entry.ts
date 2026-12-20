// Only the encrypted board is hosted on Pages. Never persist the unlock response.
const endpoint = 'https://ttpa-staff-entry.celestialferry3.chatgpt.site/unlock';

export function setupStaff() {
  const dialog = document.querySelector<HTMLDialogElement>('#staff-dialog')!;
  const code = document.querySelector<HTMLInputElement>('#staff-code')!;
  const toggle = document.querySelector<HTMLButtonElement>('#staff-reveal')!;
  const submit = document.querySelector<HTMLButtonElement>('#staff-submit')!;
  const note = document.getElementById('staff-note')!;
  const workspace = document.querySelector<HTMLDialogElement>('#staff-workspace')!;
  const frame = document.querySelector<HTMLIFrameElement>('#staff-frame')!;
  let request: AbortController | undefined;
  let source = '';
  let autoLock = 0;

  function reveal(on: boolean) {
    code.type = on ? 'text' : 'password';
    toggle.textContent = on ? '隱藏' : '顯示';
    toggle.setAttribute('aria-label', toggle.textContent + '密碼');
    toggle.setAttribute('aria-pressed', String(on));
  }
  function hint(message: string, error = false) {
    code.setAttribute('aria-invalid', String(error));
    note.textContent = message;
    if (error) { code.focus(); code.select(); }
  }
  function reset() {
    request?.abort();
    request = undefined;
    code.value = '';
    code.readOnly = false;
    submit.disabled = false;
    toggle.disabled = false;
    reveal(false);
    hint('');
  }
  function lock() {
    clearTimeout(autoLock);
    workspace.close();
    frame.src = 'about:blank';
    if (source) URL.revokeObjectURL(source);
    source = '';
  }
  function touch() {
    clearTimeout(autoLock);
    autoLock = window.setTimeout(lock, 30 * 60_000);
  }
  function leave() {
    if (confirm('尚未儲存的編輯會遺失，確定登出？')) lock();
  }
  frame.addEventListener('load', () => {
    if (!source || !workspace.open) return;
    const doc = frame.contentDocument;
    for (const event of ['pointerdown','keydown','input','scroll']) {
      doc?.addEventListener(event, touch, { passive: true, capture: true });
    }
    touch();
  });
  async function enter() {
    if (request || !dialog.open) return;
    if (!/^\d{4}$/.test(code.value)) return hint('請輸入 4 位數密碼。', true);
    if (!crypto.subtle || !window.DecompressionStream) return hint('請使用新版 Chrome、Edge 或 Safari 開啟。');
    const current = new AbortController();
    request = current;
    const {signal} = current;
    let timer = window.setTimeout(() => current.abort(), 25_000);
    code.readOnly = true;
    submit.disabled = toggle.disabled = true;
    reveal(false);
    hint('正在確認密碼…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', body: code.value, credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', redirect: 'error', signal
      });
      if (response.status === 401) return hint('密碼不正確，請再試一次。', true);
      if (response.status === 429) return hint('嘗試次數過多，請稍後再試或聯絡秘書處。');
      if (!response.ok) throw Error('Gateway not ready');
      const raw = new Uint8Array(await response.arrayBuffer());
      if (raw.length !== 32) throw Error('Invalid response');
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      raw.fill(0);
      clearTimeout(timer);
      timer = window.setTimeout(() => current.abort(), 180_000);
      code.value = '';
      hint('正在開啟內部頁，首次下載約 42 MB…');
      const bytes = new Uint8Array(42195528);
      const size = 4 * 1024 * 1024;
      const count = Math.ceil(bytes.length / size);
      let next = 0;
      let received = 0;
      async function downloadParts() {
        while (next < count && !signal.aborted) {
          const index = next++;
          const path = dialog.dataset.board + '-' + index + '.bin';
          const response = await fetch(path, { signal, credentials: 'omit' });
          if (!response.ok) throw Error('Download failed');
          const chunk = new Uint8Array(await response.arrayBuffer());
          const offset = index * size;
          if (chunk.length !== Math.min(size, bytes.length - offset)) throw Error('Incomplete download');
          bytes.set(chunk, offset);
          received += chunk.length;
          if (request === current) hint('正在開啟內部頁… ' + Math.floor(received / bytes.length * 100) + '%');
        }
      }
      await Promise.all(Array.from({ length: 4 }, downloadParts));
      if (signal.aborted) return;
      const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes.subarray(0,12)},key,bytes.subarray(12));
      const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));
      const page = await new Response(stream, {headers:{'Content-Type':'text/html;charset=utf-8'}}).blob();
      if (request !== current || !dialog.open || signal.aborted) return;
      source = URL.createObjectURL(page);
      frame.src = source;
      dialog.close();
      workspace.showModal();
      touch();
    } catch {
      current.abort();
      if (request === current) hint('暫時無法開啟，請檢查網路後重試。');
    } finally {
      clearTimeout(timer);
      if (request === current) {
        request = undefined;
        code.readOnly = submit.disabled = toggle.disabled = false;
      }
    }
  }

  code.addEventListener('input', () => hint(''));
  code.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); void enter(); }
  });
  toggle.addEventListener('click', () => { reveal(code.type === 'password'); code.focus(); });
  submit.addEventListener('click', enter);
  dialog.addEventListener('close', reset);
  document.getElementById('staff-exit')!.addEventListener('click', leave);
  workspace.addEventListener('cancel', event => { event.preventDefault(); leave(); });
  window.addEventListener('pagehide', () => {
    reset();
    if (workspace.open) lock();
  });
}
