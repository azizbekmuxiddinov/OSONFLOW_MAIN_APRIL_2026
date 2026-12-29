export const READY_EVENT = "shop-telegram"

/**
 * Fetches Telegram's official script, only when Telegram is what opened the
 * page: a visitor in a browser never pays for it. It is part of the page's
 * HTML, so it starts before the page's own code has arrived.
 */
export const TELEGRAM_BOOT = `(function(){try{var s=sessionStorage.getItem("__telegram__initParams")||"";if(!/tgWebAppData=/.test(location.hash)&&s.indexOf("tgWebAppData")<0)return;var e=document.createElement("script");e.src="https://telegram.org/js/telegram-web-app.js?65";e.onload=function(){window.dispatchEvent(new Event("${READY_EVENT}"))};document.head.appendChild(e)}catch(_){}})()`
