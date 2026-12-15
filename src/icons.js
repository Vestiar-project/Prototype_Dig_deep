(() => {
  const paths={
    mine:'M3 19h18M4 19l4-13h8l4 13M8 19v-5a4 4 0 0 1 8 0v5M3 10h18M6 6h12',
    wrench:'M21 5a6.1 6.1 0 0 1-7.9 7.9L6 20a2.1 2.1 0 0 1-3-3l7.1-7.1A6 6 0 0 1 18 2l-4.1 4.1 3 3z',
    book:'M12 6C8 3 5 4 2 4v15c3 0 7-1 10 2 3-3 7-2 10-2V4c-3 0-6-1-10 2v15',
    sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
    settings:'M9.8 2h4.4l.6 2.7 2 .8 2.3-1.3 2.8 3.4-1.7 2.2.3 2.1 2 1.8-1.6 4-2.7-.2-1.7 1.3-.4 2.8H8l-.4-2.8L6 17.5l-2.7.2-1.6-4 2-1.8.3-2.1-1.7-2.2 2.8-3.4 2.3 1.3 1.9-.8zM15.8 12a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0',
    depth:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
    trophy:'M6 3h12l-1 8q-5 9-10 0zM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v5m-4 0h8',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
    flag:'M5 22V4m0 1c6-6 8 5 15-1v10c-7 6-9-5-15 1',
    route:'M4 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M9 18h8a3.2 3.2 0 0 0 0-6H7a3 3 0 0 1 0-6h12m-3-3 3 3-3 3',
    chev:'m6 9 6 6 6-6', down:'m4 5 8 7 8-7M4 12l8 7 8-7',
    lift:'M4 3h16v18H4zM9 10l3-3 3 3m-6 4 3 3 3-3',
    pause:'M7 5h3v14H7zM14 5h3v14h-3z',
    pulse:'M2 12h5l3-9 4 18 3-9h5', auto:'M20 5v5h-5M4 19v-5h5m-4-5a8 8 0 0 1 15 1M4 14a8 8 0 0 0 15 1',
    close:'M5 5l14 14m0-14L5 19',
    drill:'M5 3h14v4H5zm2 4v5l5 9 5-9V7m-9 6 9-4m-7 8 5-3',
    magnet:'M4 4h5v10a3 3 0 1 0 6 0V4h5v10a8 8 0 0 1-16 0zM4 9h5m6 0h5',
    ore:'m3 14 4-9 8-2 6 7-2 8-9 3zM7 5l3 6 11-1m-11 1v10m0-10 9 7',
    timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 0v4m0 8 3-4m3-2 2-2',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
    check:'m4 13 5 5L20 6',
    arrow:'M4 12h16m-6-6 6 6-6 6',
    play:'M6 4v16l13-8z'
  };
  const coin='<path fill="#fcb630" stroke="#ffda74" stroke-width="1.5" d="M12 1 22 6v12l-10 5-10-5V6Z"/><path stroke="#803e09" stroke-width="2.6" d="M15 8H9v8h6M5 12h1m12 0h1"/>';
  window.icon=name=>'<svg aria-hidden="true" focusable="false" class="i i-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(name==='coin'?coin:'<path d="'+paths[name]+'"/>')+'</svg>';
  for(const el of document.querySelectorAll('[data-i]')) el.replaceWith(document.createRange().createContextualFragment(icon(el.dataset.i)));
})();
