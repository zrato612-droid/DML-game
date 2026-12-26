/* ---------- ÍCONES VETORIAIS (SVG próprios, sem emojis) ---------- */
const UI_ICONS={
 mic:'<path d="M12 14a3.500 3.500 0 0 0 3.500-3.500v-6a3.500 3.500 0 0 0-7 0v6A3.500 3.500 0 0 0 12 14zm6-3.500h-1.800a4.200 4.200 0 0 1-8.400 0H6a6 6 0 0 0 5 5.900V20H8.500v2h7v-2H13v-3.600a6 6 0 0 0 5-5.900z"/>',
 micoff:'<path d="M3.300 4.700 4.700 3.300 20.700 19.300 19.300 20.700l-4-4a6 6 0 0 1-2.300.9V20h2.500v2h-7v-2H11v-2.400a6 6 0 0 1-5-5.900h1.800a4.200 4.200 0 0 0 6.500 3.500l-1.400-1.400A3.500 3.500 0 0 1 8.500 10.500V8.200zM15.500 10.300V4.500a3.500 3.500 0 0 0-6.700-1.400zM18 10.500h-1.800c0 .6-.1 1.200-.4 1.700l1.400 1.400c.5-.9.800-1.900.8-3.100z"/>',
 spk:'<path d="M3 9v6h4l5 4V5L7 9H3zm13.500 3A4.500 4.500 0 0 0 14 8v8a4.500 4.500 0 0 0 2.500-4zM14 3.200v2.100c2.900.9 5 3.500 5 6.700s-2.100 5.800-5 6.700v2.100c4-.9 7-4.500 7-8.800s-3-7.900-7-8.800z"/>',
 spkoff:'<path d="M4.300 3 3 4.300 7.700 9H3v6h4l5 5v-6.700l4.300 4.300c-.7.500-1.400.9-2.300 1.200v2.100c1.400-.3 2.600-1 3.700-1.800l2 2 1.300-1.300L4.300 3zM12 4 9.900 6.100 12 8.200zM19 12c0 .9-.2 1.800-.5 2.600l1.500 1.500c.7-1.300 1-2.700 1-4.100 0-4.300-3-7.900-7-8.800v2.100c2.900.9 5 3.500 5 6.700zM16.500 12A4.500 4.500 0 0 0 14 8v2.200l2.500 2.500z"/>',
 voice:'<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0zM11 18.900V22h2v-3.100z"/><path d="M2.500 9v3M21.500 9v3" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" fill="none"/>',
 nade:'<circle cx="12" cy="14" r="6.500"/><path d="M9.500 6.500h5V9h-5zM14.500 5.500l4.500-1.500.6 1.800-4.600 1.600zM12 3.500c1.600 0 2.800.5 3.500 1.200l-1.300 1.300c-.5-.4-1.200-.6-2.200-.6z"/>',
 heart:'<path d="M12 21.5C5 16.5 2 12.800 2 8.600 2 5.500 4.400 3 7.400 3c1.900 0 3.600 1 4.600 2.600C13 4 14.700 3 16.600 3 19.600 3 22 5.500 22 8.600c0 4.200-3 7.900-10 12.900z"/>',
 coin:'<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zm-1 2.500h2v1.300c1.600.3 2.600 1.300 2.700 2.700h-2.100c-.1-.6-.7-1-1.600-1s-1.500.4-1.500 1c0 .5.5.800 1.700 1.1 2.400.5 3.6 1.3 3.6 3 0 1.500-1.100 2.400-2.800 2.700V19h-2v-1.200c-1.800-.3-2.900-1.400-3-3h2.100c.1.8.8 1.300 1.900 1.300 1 0 1.700-.4 1.700-1.100 0-.6-.5-.9-1.8-1.2-2.300-.5-3.500-1.300-3.500-2.900 0-1.400 1-2.300 2.600-2.600z"/>',
 gem:'<path d="M6 3h12l4.500 6L12 22 1.500 9zm1 2L4.500 8.300h4zm4 0l-2 3.300h6L13 5zm6 0l-1.500 3.300h4zM4.800 10l5.700 7.500L8.800 10zm6 0L12 17.800 13.2 10zm4.400 0l-1.700 7.500L19.200 10z"/>',
 cart:'<path d="M2 3h3.500l1 3H22l-2.500 9H8.200l-.5 2H20v2H5.2l1.300-5L4 5H2zm7 17a1.800 1.800 0 1 1 0 3.600A1.800 1.800 0 0 1 9 20zm9 0a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z"/>',
 helmet:'<path d="M3 15c0-6 3.800-10.500 9-10.500s9 4.500 9 10.500h1v3h-7l-1-2H10l-1 2H2v-3zm9-8.500c-3 0-5.300 2-6.200 5h12.400c-.9-3-3.200-5-6.200-5z"/>',
 vest:'<path d="M6 2h3.5c.5 1.600 1.4 2.400 2.5 2.400S14 3.600 14.500 2H18v5c0 1.500.8 2.6 2 3v12H4V10c1.200-.4 2-1.500 2-3zm1 11v3h4.200v-3zm5.800 0v3H17v-3zM7 18v2h10v-2z"/>',
 backpack:'<path d="M9 2h6a2 2 0 0 1 2 2v1.200c2.400.8 3 3 3 5.3V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9.500c0-2.3.6-4.500 3-5.3V4a2 2 0 0 1 2-2zm0 2v1h6V4zM7 13v5h10v-5zm2 2h6v1.500H9z"/>',
 shirt:'<path d="M8 2.500L2 6.500 4.500 11 7 9.800V21.500h10V9.800l2.5 1.2L22 6.500l-6-4c-.8 1.6-2.2 2.5-4 2.5s-3.2-.9-4-2.500z"/>',
 smile:'<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM8.500 8a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zm7 0a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zM6.500 13.500c.7 3 2.900 4.8 5.500 4.8s4.8-1.800 5.5-4.800z"/>',
 history:'<path d="M13 3a9 9 0 1 1-8.8 11h2.2A7 7 0 1 0 13 5c-2 0-3.700.8-5 2l3 3H3V2l3.5 3.500A9 9 0 0 1 13 3zm-1 4h2v5l4 2.400-1 1.700-5-3z"/>',
 close:'<path d="M5 2.500L12 9.500l7-7L21.500 5l-7 7 7 7-2.5 2.500-7-7-7 7L2.500 19l7-7-7-7z"/>',
 check:'<path d="M9 17.500L3.500 12 1 14.5 9 22.5 23 6.500 20.500 4z"/>',
 lock:'<path d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm2 0h6V7a3 3 0 0 0-6 0zm2 4v4h2v-4z"/>',
 bot:'<path fill-rule="evenodd" d="M11 1h2v4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5zM9 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-7 7v2h8v-2zM1 10h2v6H1zm20 0h2v6h-2z"/>',
 clock:'<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 4v7l5 3 1-1.700-4-2.4V6z"/>',
 target:'<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/>',
 search:'<path fill-rule="evenodd" d="M10 2a8 8 0 0 1 6.300 12.9l6 6-2.400 2.400-6-6A8 8 0 1 1 10 2zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>',
 fire:'<path d="M2.5 10.5C2.5 7 3.5 4.5 5 3c1.500 1.500 2.5 4 2.5 7.500v.5h-5zm0 2h5v6h-5zm0 7h5V22h-5zM9.500 9C9.500 5.500 10.500 3 12 1.500c1.500 1.500 2.500 4 2.500 7.500v.5h-5zm0 2h5v7.500h-5zm0 8.500h5V22h-5zm7-9c0-3.500 1-6 2.500-7.500 1.500 1.500 2.500 4 2.500 7.500v.5h-5zm0 2h5v6h-5zm0 7h5V22h-5z"/>',
 aim:'<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7.500"/><path d="M12 1v7M12 16v7M1 12h7M16 12h7"/></g><circle cx="12" cy="12" r="1.600"/>',
 reload:'<g fill="none" stroke="currentColor" stroke-width="2.200"><path d="M4.500 9A8 8 0 0 1 18.500 7M19.500 15A8 8 0 0 1 5.500 17"/></g><path d="M21.500 3.500l-.6 7.200-6.400-3.400zM2.500 20.500l.6-7.200 6.400 3.400z"/><path d="M10 11c0-2 .8-3.500 2-4.500 1.200 1 2 2.500 2 4.500zm0 1h4v4.500h-4z"/>',
 jump:'<circle cx="13.500" cy="3.800" r="2.400"/><g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M11.500 8.500l-1 6M11.500 8.500l5-3M11.500 9l-5.500 1.500M10.500 14.500l5.500 1-2 4M10.500 14.500l-4 1.500-1 3.500"/></g><path d="M3 21.500h18V23H3z" opacity=".7"/>',
 crouch:'<circle cx="14.500" cy="6" r="2.500"/><g fill="none" stroke="currentColor" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10.500l-4 5M12 11l4.500 2.500 4-1M8 15.500l7 .5.500 5M8 15.500l-1.500 5.500H3"/></g><path d="M2 22.500h20V24H2z" opacity=".7"/>',
 sprint:'<circle cx="16" cy="3.600" r="2.400"/><g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M13.500 8l-3 6.500M13.500 8.500l-5 1-2 3M14 8.500l2.500 3.500 4 .5M10.500 14.500l4.500 2.500-1.500 5.500M10.500 14.500l-3 4.500-4.500 1"/></g><path d="M1 5h7v1.600H1zM2 8.200h4v1.600H2z" opacity=".75"/>',
 swap:'<path d="M3 7h13V3l6 5.500-6 5.500v-4H3zM21 14H8v-4l-6 5.500L8 21v-4h13z" transform="translate(0 .5)"/>',
 bag:'<path d="M9 2h6a2 2 0 0 1 2 2v1.500h-2V4H9v1.500H7V4a2 2 0 0 1 2-2zM7 6h10c2 0 3 2 3 5v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9c0-3 1-5 3-5zm0 7v6h10v-6h-3.500v2h-3v-2zm-4.500-1H3v7h-.5A1.500 1.500 0 0 1 1 17.500v-4A1.500 1.500 0 0 1 2.500 12zM21 12h.5a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H21z"/>',
 map:'<path d="M2 5l6-2.500v16.500L2 21.500zM9.500 2.500l5 2.500v16.500l-5-2.500zM16 5l6-2.500V19l-6 2.500z"/><circle cx="12" cy="10" r="2" fill="#000" opacity=".55"/>',
 gear:'<path fill-rule="evenodd" d="M10 1h4l.6 3 2 .85 2.600-1.700 2.800 2.800-1.700 2.600.85 2 3 .6v4l-3 .6-.85 2 1.700 2.600-2.800 2.800-2.600-1.700-2 .85-.6 3h-4l-.6-3-2-.85-2.600 1.700-2.800-2.800 1.700-2.600-.85-2-3-.6v-4l3-.6.85-2-1.700-2.600 2.800-2.800 2.600 1.700 2-.85zm2 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>',
 health:'<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
 armor:'<path d="M7 2l2.500 2.500h5L17 2l4 2.500-1.500 5.500V22h-15V10L3 4.500zm0 11v2.500h10V13zm0 4.500V20h4v-2.500zm6 0V20h4v-2.500z"/>',
 ammo:'<path d="M5 9c0-3 1-5 2.500-6C9 4 10 6 10 9zm0 1.500h5V19H5zM4.500 20h6v2h-6zM14 9c0-3 1-5 2.500-6C18 4 19 6 19 9zm0 1.500h5V19h-5zm-.5 9.500h6v2h-6z"/>',
 skull:'<path fill-rule="evenodd" d="M12 2c5.500 0 9 3.700 9 8.500 0 2.800-1.200 4.800-3 6V21h-2.500v-2h-1.500v2h-4v-2H8.500v2H6v-4.500c-1.800-1.200-3-3.200-3-6C3 5.700 6.500 2 12 2zM8 9.500a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zm8 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zM12 14l-1.300 2.500h2.6z"/>',
 soldier:'<path d="M12 2c4.400 0 7.500 3 7.500 7v1.500H21V12H3v-1.500h1.500V9c0-4 3.100-7 7.500-7zM6 13h12c0 3.500-2.5 6-6 6s-6-2.500-6-6zm-3 9c.8-2.500 3-3.800 4.500-3.800L12 21l4.500-2.800c1.500 0 3.700 1.300 4.500 3.800z"/>',
 eye:'<path fill-rule="evenodd" d="M12 5c5 0 9 3.500 11 7-2 3.500-6 7-11 7S3 15.500 1 12c2-3.500 6-7 11-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>',
 prev:'<path d="M15.500 3L18 5.500 11.500 12l6.500 6.500-2.5 2.500-9-9z"/>',
 next:'<path d="M8.500 3L6 5.500l6.500 6.500L6 18.500 8.500 21l9-9z"/>',
 star:'<path d="M12 2l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.200l-6.100 3.400 1.400-6.800L2.200 9.100l6.900-.8z"/>',
 play:'<path d="M5 3l16 9-16 9z"/>',
 users:'<circle cx="8" cy="7" r="3.500"/><circle cx="17" cy="8" r="3"/><path d="M1.500 20c0-4.500 3-7.500 6.500-7.500s6.500 3 6.500 7.500zM15.500 20c0-3-1-5.300-2.400-6.800.9-.6 2.300-1 3.900-1 3 0 5.500 2.800 5.500 7.800z"/>',
 versus:'<path d="M3 3h3l10 10 2-2 1.500 1.500-2 2L21 18v3h-3l-3.500-3.500-2 2L11 18l2-2L3 6zm18 0h-3l-4.500 4.500L17 11l4-5zM9.5 12.500L6 16l-2-2-1.500 1.500 2 2L3 19v2h3l1.500-1.500 2 2L11 20l-2-2 3.500-3.500z"/>',
 medal:'<path d="M5 1h5l3 7h-5zm14 0h-5l-1.500 3.500L15 10z"/><path fill-rule="evenodd" d="M12 8a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15zm0 3l-1.300 2.700-3 .4 2.200 2.1-.6 3 2.700-1.4 2.700 1.4-.6-3 2.200-2.1-3-.4z"/>'
};
const GUN_ICONS={ /* silhuetas 64x24, cano para a direita */
 nade:'<path d="M32 22a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM29 2h6v3h-6zM35 3l9-2 1 2.500-9 2.500z" fill-rule="evenodd"/>',
 ak47:'<path d="M1 9l11-1 2 1h26V8h10v1h9V7h2v2h2v2H50v2H40v-1h-9c1 4 3 7 6 9l-4 2c-4-3-6-7-7-11h-4l-2 6h-4l2-6h-5L2 15l-1-1z"/>',
 m4a1:'<path d="M2 8h6v2h6V8h20V5h3v3h7v1h8V8h2v1h9v2h-9v1h-4v1H36v-1h-5l2 8h-5l-1-8h-4l-2 6h-4l2-6H8v3H2zm16 0V5h12v3h-2V6.500h-8V8z"/>',
 ump:'<path d="M6 7h40v2h8v3H42v1h-8v9h-5v-9h-5l-2 6h-4l2-6h-6l-6 2H4V9h2zm12-3h14v2H18z"/>',
 awm:'<path d="M1 9h15l2 1h20V9h25v2H38v2h-5v3h-4v-3h-5l-2 5h-4l1-5h-7l-9 4-2-1zM18 4h22v2.500H18zm-2-1h4v5h-4zm22 0h5v5h-5zM23 6h2v4h-2zm10 0h2v4h-2z"/>',
 deagle:'<path d="M13 6h39v2h1v5H36v1c0 3-5 3-6 1h-2l-3 8h-9l3-10h-6zm2-2h3v2h-3zm31 0h3v2h-3zM31 13v1c0 1 3 1 3 0v-1z"/>',
 scar:'<path d="M2 9h12V7h20V5h8v2h6v1h14v2H48v4H36l2 7h-6l-2-7h-5l-2 5h-4l2-6h-7l-5 3H2z"/>',
 mp40:'<path d="M2 9h16V8h26v1h16v2H44v2h-9v9h-4v-9h-7l-2 6h-4l2-6h-8l-4 4H2v-2l4-4H2zm52-3h2v3h-2z"/>',
 p90:'<path d="M6 8h44v2h8v2h-8l-6 6h-6l-2-4h-4l-2 5h-6l-2-5c-4 4-10 5-16 3zm8-3h30v2.500H14z"/>',
 vector:'<path d="M5 8h3V7h40v2h8v3H46l-4 4h-3v7h-5v-7l-2-3h-4l-4 8h-5l3-9h-6v-2H8v5H5z"/>',
 thompson:'<path d="M1 11l13-3h26v1h20V8h2v3H43v2h-4l-2 6h-3v-5h-2a6 6 0 1 1-8-1h-3l-3 7h-4l3-8-12 3H1zm26 1.500a4 4 0 1 0 .1 0z"/>',
 m1887:'<path d="M1 11l15-3h16v1h30v3H32v1h28v2H40v1H30c0 5-9 5-9 0l-7-1-11 4-2-1zm22 4c0 2.500 5 2.500 5 0z"/>',
 glock:'<path d="M18 6h30v5H34v2c-1 3-5 3-6 0h-1l-3 8h-7l3-10h-2zm2-2h3v2h-3zm23 0h3v2h-3z"/>',
 famas:'<path d="M3 9h49v1h10v2H50v2H36l-2 6h-4l1-6h-4l-7 5h-4l2-5H3zm11 0l4-5h22l4 5h-3l-2.500-3h-19L17 9z"/>',
 xm8:'<path d="M3 10c5-3 13-3 19-2h24l6 1h10v2H50l-4 3h-8l2 8h-6l-2-8h-5l-2 5h-4l2-5h-7l-8 3H3zm17-4c3-4 14-4 18 0h-4c-3-2-7-2-10 0z"/>',
 groza:'<path d="M3 8h45v1h12v2H46v2h-6l-2 5h-4l1-5h-7l-3 1c1 4 3 6 5 8l-5 1c-4-2-7-6-8-10H3zm20-4h16v3H23z"/>'
};
const icon=(n,cls='ic')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${UI_ICONS[n]||''}</svg>`;
const gunIcon=(k,cls='gic')=>`<svg class="${cls}" viewBox="0 0 64 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${GUN_ICONS[k]||GUN_ICONS.ak47}</svg>`;

/* ---------- CS RANK: nove insígnias ---------- */
let rankUid=0;
function rankIcon(i,size=64){
 const u='rk'+(rankUid++),P=[['#f0b27a','#b06a34','#5e3214'],['#ffffff','#b9c4cc','#5d6972'],['#fff2a8','#f0b81e','#8a5c00'],['#e6fbff','#59c8ff','#14558f'],['#b9ffd9','#16b36a','#06502f'],['#ffb3bd','#e01b3c','#6d0418'],['#e9c6ff','#9b45e8','#3d1170'],['#ffd0a8','#ff5a1f','#7d1600'],['#fffbe0','#ffcc33','#d0142c']][i];
 const g=`url(#${u})`,m=`url(#${u}m)`,dk='#14181d';
 const defs=`<defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset=".5" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}"/></linearGradient><linearGradient id="${u}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[2]}"/></linearGradient></defs>`;
 const shield=`<path d="M50 6L86 18v30c0 24-16 38-36 46C30 86 14 72 14 48V18z" fill="${g}" stroke="${m}" stroke-width="3"/><path d="M50 15l28 9v24c0 18-12 29-28 36-16-7-28-18-28-36V24z" fill="${dk}" opacity=".82"/>`;
 const chev=y=>`<path d="M30 ${y}l20 11 20-11v9L50 ${y+20} 30 ${y+9}z" fill="${g}" stroke="${P[0]}" stroke-width=".8"/>`;
 const star=(x,y,r,f=g)=>{let p='';for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,q=k%2?r*.45:r;p+=(k?'L':'M')+(x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1)}return `<path d="${p}z" fill="${f}" stroke="${P[0]}" stroke-width=".8"/>`};
 const wing=(n,sp)=>{let s='';for(let k=0;k<n;k++){const y=30+k*sp;s+=`<path d="M36 ${y+8}L${3+k*5} ${y-10+k}L${9+k*5} ${y+6}L38 ${y+18}z" fill="${g}" stroke="${P[2]}" stroke-width="1"/>`}return s+`<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`};
 const leaves=()=>{let s='';for(let k=0;k<5;k++){const y=78-k*13,x=16-Math.sin(k*.75)*7;s+=`<path d="M${x+8} ${y+6}C${x-6} ${y+6} ${x-8} ${y-6} ${x-2} ${y-10}C${x+6} ${y-6} ${x+10} ${y-2} ${x+8} ${y+6}z" fill="${g}" stroke="${P[2]}" stroke-width=".8"/>`}return s+`<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`};
 const crown=y=>`<path d="M32 ${y+18}L28 ${y}l12 9L50 ${y-6}l10 15 12-9-4 18z" fill="${m}" stroke="${P[2]}" stroke-width="1.200"/><circle cx="28" cy="${y}" r="2.500" fill="${P[0]}"/><circle cx="50" cy="${y-6}" r="3" fill="${P[0]}"/><circle cx="72" cy="${y}" r="2.500" fill="${P[0]}"/>`;
 let b='';
 if(i===0)b=shield+chev(38);
 else if(i===1)b=shield+chev(30)+chev(48)+`<path d="M40 6h20l-10 8z" fill="${m}"/>`;
 else if(i===2)b=`<path d="M14 26L3 32l11 8zM86 26l11 6-11 8z" fill="${g}"/>`+shield+star(50,30,11)+chev(40)+chev(52)+chev(64).replace(/opacity="[^"]*"/,'');
 else if(i===3)b=wing(2,16)+`<path d="M28 20h44l17 22-39 50-39-50z" fill="${g}" stroke="#fff" stroke-width="2.500"/><path d="M28 20l8 22-25 0zM72 20l-8 22h25zM36 42h28L50 92zM28 20h44l-8 22H36z" fill="none" stroke="#fff" stroke-width="1.200" opacity=".85"/><path d="M36 42L50 20l14 22z" fill="#fff" opacity=".45"/><path d="M36 42h14v50z" fill="#fff" opacity=".18"/>`;
 else if(i===4)b=leaves()+`<path d="M38 8h24l16 18v48L62 92H38L22 74V26z" fill="${g}" stroke="${m}" stroke-width="3"/><path d="M42 24h16l8 11v30l-8 11H42l-8-11V35z" fill="${m}" opacity=".75"/><path d="M38 8l4 16M62 8l-4 16M78 26l-12 9M78 74l-12-9M62 92l-4-16M38 92l4-16M22 74l12-9M22 26l12 9" stroke="#eafff3" stroke-width="1.200" fill="none"/>`;
 else if(i===5)b=`<path d="M2 30l26 8-6 12 6 12-26 8 12-20zM98 30l-26 8 6 12-6 12 26 8-12-20z" fill="${g}" stroke="${P[0]}" stroke-width="1"/><path d="M50 1l8 15H42zM50 99l-8-15h16z" fill="${m}"/><path d="M50 12l33 19v38L50 88 17 69V31z" fill="${g}" stroke="${m}" stroke-width="3"/><path d="M50 28l19 11v22L50 72 31 61V39z" fill="${m}" opacity=".8"/><path d="M50 12v16M83 31l-14 8M83 69l-14-8M50 88V72M17 69l14-8M17 31l14 8" stroke="#ffe3e7" stroke-width="1.300" fill="none"/>`;
 else if(i===6)b=wing(3,13)+`<circle cx="50" cy="52" r="27" fill="${g}" stroke="${m}" stroke-width="4"/><circle cx="50" cy="52" r="18" fill="${dk}" opacity=".85"/>`+star(50,52,16,m)+`<path d="M50 6l8 14-8 8-8-8z" fill="${m}" stroke="${P[2]}"/><path d="M36 80h28L50 96z" fill="${g}"/>`;
 else if(i===7)b=wing(4,12)+`<path d="M50 30l27 14v24L50 95 23 68V44z" fill="${g}" stroke="${m}" stroke-width="3.500"/><path d="M50 41l18 9v15L50 83 32 65V50z" fill="${dk}" opacity=".85"/>`+star(50,61,14,m)+crown(14)+star(14,84,7)+star(86,84,7);
 else{let rays='';for(let k=0;k<16;k++){const a=k*Math.PI/8,r=k%2?40:49,x=50+Math.cos(a)*r,y=54+Math.sin(a)*r;rays+=`<path d="M${(50+Math.cos(a-.17)*24).toFixed(1)} ${(54+Math.sin(a-.17)*24).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}L${(50+Math.cos(a+.17)*24).toFixed(1)} ${(54+Math.sin(a+.17)*24).toFixed(1)}z" fill="${k%2?'#ff7a1a':'#ffd34d'}"/>`}
  b=rays+`<path d="M46 72C22 72 4 52 3 24c9 14 17 16 24 17C18 34 15 24 16 15c7 17 18 22 30 25zM54 72c24 0 42-20 43-48-9 14-17 16-24 17 9-7 12-17 11-26-7 17-18 22-30 25z" fill="${g}" stroke="#fff3c4" stroke-width="1.200"/><circle cx="50" cy="56" r="23" fill="${g}" stroke="#fff6cf" stroke-width="3.500"/><circle cx="50" cy="56" r="15" fill="#3a0610"/>`+star(50,56,13,m)+crown(13)+`<path d="M36 80l14 18 14-18-14 5z" fill="${g}" stroke="#fff3c4"/>`}
 return `<svg class="rank" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${D.RANKS[i].n}">${defs}${b}</svg>`}
