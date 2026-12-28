/**
 * `isDesktopEnv` from padkit, small enough to run in <head> before anything is painted. It sets
 * `html[data-desktop]`, which hides the phone page until the desktop one takes over (app/desktop.css).
 * desktop.test.ts checks that the two always agree. Kept apart from the hooks so the server can import it.
 */
export const GATE_SCRIPT = `(function(){try{var n=navigator,u=n.userAgent,w=innerWidth,h=innerHeight,c=window.Capacitor,m=function(q){return matchMedia(q).matches};
if(w>=960&&h>=540&&w>h&&!(c&&c.isNativePlatform&&c.isNativePlatform())&&(/\\b(SMART-?TV|SmartTV|GoogleTV|Android ?TV|AppleTV|HbbTV|NetCast|Web0S|BRAVIA|AFT[A-Z0-9]+|CrKey|Xbox|PlayStation)\\b/i.test(u)||(!/\\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|Opera Mini|IEMobile)\\b/i.test(u)&&!(/Macintosh/i.test(u)&&n.maxTouchPoints>1)&&m("(pointer: fine)")&&m("(hover: hover)"))))document.documentElement.dataset.desktop=""}catch(e){}})()`;
