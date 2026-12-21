const paths = {
  sound: '<path d="M11 4 5.5 9H2.8v6h2.7l5.5 5zM15 8.5a5 5 0 0 1 0 7M18 5a10 10 0 0 1 0 14"/>',
  muted: '<path d="M11 4 5.5 9H2.8v6h2.7l5.5 5zM16 9l6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4.3 2.4c-1.2.7-1.6 1.1-1.6 2.3M12 17v.1"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5"/>',
  shrink: '<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 15v2"/>',
  loop: '<path d="m14 3 4 4-4 4M18 7H7a4 4 0 0 0-4 4v2m7 8-4-4 4-4m-4 4h11a4 4 0 0 0 4-4v-2"/>',
  sync: '<path d="M4.6 5v5h5M5 10a7.5 7.5 0 1 1 .4 6"/>',
  phase: '<path d="M1 12q5.5-16 11 0t11 0M1 12q5.5 16 11 0t11 0"/>',
  fit: '<path d="M8 4H4v16h4m8 0h4V4h-4M9 12h6"/>',
  play: '<path d="M6 4a1 1 0 0 1 1.5-.85l13 8a1 1 0 0 1 0 1.7l-13 8A1 1 0 0 1 6 20z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M9 6v13m6-13v13"/><path d="M8 6h2v7H8zm6 0h2v7h-2z" fill="currentColor"/>',
  music: '<path d="M9 17V6l11-2v11M9 10l11-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  midi: '<circle cx="12" cy="12" r="10"/><path d="M6 12v.5M18 12v.5M12 6v.5M8 8v.5M16 8v.5M11 22v-3h2v3"/>'
}

export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true">${paths[name]}</svg>`
}

document.querySelectorAll('[data-icon]').forEach(node => node.outerHTML = icon(node.dataset.icon))
