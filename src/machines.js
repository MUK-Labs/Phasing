// SVG parts share a coordinate system in each deck. Only the reel faces rotate.
function radial(id, stops) {
  return `<radialGradient id="${id}" cx=".4" cy=".35" r=".7">${colors(stops)}</radialGradient>`
}
function linear(id, stops, x=1, y=1) {
  return `<linearGradient id="${id}" x2="${x}" y2="${y}">${colors(stops)}</linearGradient>`
}
function colors(stops) {
  return stops.split(' ').map((color, i, list) =>
    `<stop offset="${i / (list.length - 1)}" stop-color="#${color}"/>`).join('')
}
function ring(r, fill, stroke='none', width=1) {
  return `<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
}
function repeat(n, draw) {
  return Array.from({length:n}, (_, i) => draw(i)).join('')
}
function thirds(shape) {
  return repeat(3, i => `<g transform="rotate(${i * 120})">${shape}</g>`)
}

function machine(id, accent, angle) {
  const opening = 'M-44-71 Q0-96 44-71 Q56-64 47-52 L29-33 Q24-28 17-31 Q0-38-17-31 Q-24-28-29-33 L-47-52 Q-56-64-44-71Z'
  const reel = (x, start) => `
    <g transform="translate(${x} 111)">
      <g filter="url(#shadow)">${ring(103,'#1c1c1a','#363531',2)}</g>
      ${ring(103,'url(#edge)','#161713')}
      ${ring(101,'#131413','#50514d')}
      ${ring(94,'url(#tape)','#11110e')}
      ${repeat(48, i => ring(39+i*1.1,'none', i%3===0?'#523f2f':'#150f0b',.48))}
      <g class="spin" data-angle="${start}" transform="rotate(${start})">
        <g mask="url(#cut)">
          ${ring(100,'url(#face)','#121310')}
          ${ring(99,'none','#646460',.85)}
          ${ring(96,'none','#1a1b19',1.2)}
          ${ring(92,'none','#464744',.7)}
          ${ring(34,'none','#11120f',1)}
          ${thirds(`<path d="${opening}" fill="none" stroke="#62625d" stroke-width="2.7"/>
            <path d="${opening}" transform="translate(0 1)" fill="none" stroke="#080907" stroke-width="3"/>`)}
        </g>
        <rect x="-3.6" y="-99" width="7.2" height="13" rx="1" fill="${accent}"/>
        ${thirds(`<g transform="translate(0 56)">${ring(3.55,'#151614','#51524f',.7)}${ring(1.7,'#090a09')}</g>`)}
        ${ring(32,'#252623','#535450')}
        ${ring(29,'#171816','#0e0e0d')}
        ${ring(26,'url(#chrome)','#080907',1.4)}
        ${ring(23,'none','#706f69',.9)}
        ${ring(20,'url(#steel)','#ededeb',1)}
        ${thirds('<rect x="-3.5" y="-19" width="7" height="12" rx="3.5" fill="#171815" stroke="#777873"/>')}
        ${ring(9,'url(#chrome)','#232420',1.2)}
        ${ring(6,'url(#steel)','#eee')}
        ${ring(2.6,'#333430','#777')}
      </g>
      ${ring(101,'url(#sheen)')}
    </g>`
  const roller = (x,y,scale) => `
    <g transform="translate(${x} ${y}) scale(${scale})">
      ${ring(15,'#272724','#171714')}
      ${ring(12,'url(#chrome)','#383936')}
      ${ring(9,'url(#steel)','#f0f0ee')}
      ${ring(4,'#272825','#656761')}
      ${ring(2.5,'url(#steel)')}
    </g>`
  const drawing = `
  <svg viewBox="0 0 500 284" xmlns="http://www.w3.org/2000/svg">
    <defs>
      ${linear('edge','4c4c48 ddded9 262724 161715 60615d 11120f')}
      ${linear('chrome','f7f7f4 a8a8a4 fffffe 868680 e7e8e4 656661')}
      ${linear('steel','8c8d86 eaeaeb bbbbb7 f6f6f2 898a86')}
      ${linear('block','636461 333432 2a2a27 201f1e 131412',0,1)}
      ${linear('face','51524f 343533 252624 20211f 363734 232422')}
      ${radial('tape','1c130e 35291f 3c3026 1d1510')}
      <linearGradient id="sheen" x2=".4" y2="1">
        <stop stop-color="#fff" stop-opacity=".075"/>
        <stop offset=".5" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-opacity=".13"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="4" stdDeviation="3" flood-opacity=".35"/>
      </filter>
      <mask id="cut" x="-103" y="-103" width="206" height="206" maskUnits="userSpaceOnUse">
        ${ring(101,'white')}${thirds(`<path d="${opening}"/>`)}
      </mask>
    </defs>
    <g stroke="#3b291d" stroke-width="3" fill="none">
      <path d="M44 130 74 238 Q77 248 89 250 L149 259 H351 L411 250 Q423 248 426 238 L456 130"/>
    </g>
    ${reel(132, angle)}${reel(368, angle+83)}
    <g filter="url(#shadow)">
      ${roller(89,234,1)}${roller(411,234,1)}
      ${roller(148,249,.63)}${roller(352,249,.63)}
      <g transform="translate(250 246)">
        <rect x="-78" y="-21" width="156" height="44" rx="8" fill="#141412"/>
        <rect x="-78" y="-22" width="156" height="41" rx="8" fill="url(#block)" stroke="#272824"/>
        <rect x="-61" y="-11" width="122" height="19" rx="3" fill="#0f100f" stroke="#565753"/>
        ${repeat(23,i=>`<rect x="${-56+i*5}" y="-7" width="3.6" height="11" rx=".7" fill="${accent}" class="segment" opacity="${i===0?1:.17}"/>`)}
        ${[-69,69].map(x => `<g transform="translate(${x} -2)">${ring(3,'#171815','#555651')}<path d="m-2 2 4-4" stroke="#696a65"/></g>`).join('')}
      </g>
    </g>
  </svg>`
  return drawing.replace(/(id="|url\(#)([a-z]+)/g, `$1${id}-$2`)
}

export function mountMachines() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const meters = Array.from(document.querySelectorAll('.mechanism'), (host,i) => {
    host.innerHTML = machine(i ? 'b':'a', i ? '#4787ff':'#ff622a', i ? 31 : -24)
    const reels = host.querySelectorAll('.spin')
    const lights = host.querySelectorAll('.segment')
    let peak = 0
    return (seconds, level, playing) => {
      if (!reduced.matches) {
        for (const reel of reels) {
          const angle = +reel.dataset.angle - seconds * 93
          reel.setAttribute('transform', `rotate(${angle % 360})`)
        }
      }
      peak = playing ? Math.max(level,peak*.91) : 0
      const n = Math.round(Math.sqrt(peak)*27)
      lights.forEach((rect,j) => rect.setAttribute('opacity', j===0 || j<n ? 1 : .17))
    }
  })
  return (times, levels, playing) => meters.forEach((draw,i) => draw(times[i], levels[i], playing))
}
