/**
 * Показ rewarded-рекламы.
 * Сейчас заглушка: отсчёт и кнопка награды.
 * Позже showRewardedAd можно заменить вызовом настоящей сети, не меняя игровые экраны.
 */

const STUB_SECONDS = 5;

export function showRewardedAd(options = {}) {
  const seconds = Math.max(1, options.seconds || STUB_SECONDS);
  return new Promise((resolve) => {
    const overlay = typeof document !== "undefined" ? document.getElementById("ad-stub") : null;
    if (!overlay) {
      resolve({ rewarded: true, stub: true });
      return;
    }
    const label = overlay.querySelector("[data-ad-timer]");
    const claim = overlay.querySelector("[data-ad-claim]");
    const cancel = overlay.querySelector("[data-ad-cancel]");
    const status = overlay.querySelector("[data-ad-status]");
    overlay.hidden = false;
    if (claim) claim.hidden = true;
    if (status) status.textContent = "Идёт рекламная пауза";
    let left = seconds;
    if (label) label.textContent = String(left);

    const finish = (rewarded) => {
      clearInterval(timer);
      overlay.hidden = true;
      claim?.removeEventListener("click", onClaim);
      cancel?.removeEventListener("click", onCancel);
      resolve({ rewarded, stub: true });
    };
    const onClaim = () => finish(true);
    const onCancel = () => finish(false);
    claim?.addEventListener("click", onClaim);
    cancel?.addEventListener("click", onCancel);

    const timer = setInterval(() => {
      left -= 1;
      if (label) label.textContent = String(Math.max(0, left));
      if (left <= 0) {
        clearInterval(timer);
        if (status) status.textContent = "Можно забрать награду";
        if (claim) claim.hidden = false;
      }
    }, 1000);
  });
}
