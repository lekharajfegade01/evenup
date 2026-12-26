/** Takes the opening logo (in index.html) away once its animation has played. A tap skips it. */
const splash = document.getElementById('splash');
const remove = () => splash?.remove();
splash?.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) remove(); });

export async function endSplash() {
  if (!splash?.isConnected) return;
  await Promise.allSettled(splash.getAnimations({ subtree: true }).map((a) => a.finished));
  splash.classList.add('gone');
  setTimeout(remove, 300);
}
