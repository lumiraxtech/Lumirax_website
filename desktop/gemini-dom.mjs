// Serialized into the Gemini view; no Electron/Node APIs or account data leave it.
export function geminiDom(doc = document) {
  const label = el => el.getAttribute('aria-label') || el.getAttribute('data-tooltip') || el.innerText || el.textContent || '';
  const matches = (el, pattern) => label(el).split('\n').some(line => pattern.test(line.trim()));
  const visible = el => !!el && el.getAttribute('aria-hidden') !== 'true' && el.getClientRects().length > 0 && (!el.checkVisibility || el.checkVisibility({checkVisibilityCSS:true}));
  const enabled = el => !el.disabled && el.getAttribute('aria-disabled') !== 'true';
  const download = /^(下載(?:完整大小.*|圖片|影片|\s*GIF)?|Download(?: full.*| image| video|\s*GIF)?)$/i;
  const more = /^(更多選項|More options)$/i;
  const latest = () => [...doc.querySelectorAll('model-response')].at(-1);
  const hasMedia = response => !!response && ([...response.querySelectorAll('img')].some(img => img.complete && img.naturalWidth >= 256 && img.naturalHeight >= 128) || [...response.querySelectorAll('video')].some(video => video.readyState >= 2));
  const controls = response => response ? [...response.querySelectorAll('button')] : [];
  // Folded long prompts still have their complete text in the DOM.
  const prompt = () => { const query=[...doc.querySelectorAll('user-query')].at(-1);return query?.textContent || query?.innerText || ''; };
  const normalize = text => text.replace(/\s+/g, '');
  return {
    snapshot() {
      const responses = [...doc.querySelectorAll('model-response')], response = responses.at(-1), buttons = [...doc.querySelectorAll('button')];
      const input = doc.querySelector('[contenteditable="true"][role="textbox"],rich-textarea [contenteditable="true"]');
      const signedIn = !!doc.querySelector('a[href*="accounts.google.com/SignOutOptions"]');
      return {
        ready:!!input && signedIn,
        canSend:buttons.some(button => matches(button,/^(傳送訊息|Send message|Send)$/) && enabled(button)),
        prompt:prompt(), busy:buttons.some(button => matches(button,/停止回覆|停止回應|Stop response/i)),
        responses:responses.length, text:(response?.innerText || '').slice(-3000),
        download:controls(response).some(button => enabled(button) && matches(button,download)) || (hasMedia(response) && controls(response).some(button => enabled(button) && matches(button,more))),
      };
    },
    downloadStep({menuOpened=false,menuId=null,expectedPrompt=''} = {}) {
      if (expectedPrompt && !normalize(prompt()).includes(normalize(expectedPrompt))) return {state:'wrong-prompt'};
      const response=latest(), buttons=controls(response);
      const direct=buttons.find(button => enabled(button) && matches(button,download));
      if (direct) { direct.click(); return {state:'clicked'}; }
      if (!hasMedia(response)) return {state:'waiting-media'};
      const trigger=buttons.find(button => enabled(button) && matches(button,more));
      if (!trigger) return {state:'waiting-control'};
      if (!menuOpened) {
        const ownId=trigger.getAttribute('aria-controls');
        if (!ownId || !visible(doc.getElementById(ownId))) trigger.click();
        return {state:'menu-opened',menuId:trigger.getAttribute('aria-controls') || null};
      }
      // A permanent navigation menu is not a popup. Never infer ownership just
      // because there is only one visible menu elsewhere on the page.
      const ownId=trigger.getAttribute('aria-controls');
      if(menuId && ownId && menuId!==ownId)return {state:'wrong-menu'};
      const menu=doc.getElementById(ownId || menuId);
      if (!visible(menu)) return {state:'waiting-menu'};
      const item=[...menu.querySelectorAll('[role="menuitem"],button')].find(button=>enabled(button) && matches(button,download));
      if (!item) return {state:'waiting-item'};
      item.click();return {state:'clicked'};
    },
  };
}
