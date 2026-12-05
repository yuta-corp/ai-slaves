"use client"

import { useEffect, useRef } from "react"

/**
 * Floo.design landing: the sky opens on load, the headline lands line by line,
 * then a scroll story folds the hero into a header and plays the agent demo.
 * Scrolls inside its own box; the 1440x1036 design scales to fit.
 */

// The pages of the platform and the labels that call to them. The two are
// written down: the markup of the landing receives them, and they never
// carry anything but the paths and the words of the platform.
export type FlooCtaHref = "/sign-up" | "/sign-in" | "/chat"
export type FlooCtaLabel = "Get started" | "Sign in" | "Open the chat"

export interface FlooLandingScrollProps {
  className?: string
  /** Where the calls to action lead. */
  ctaHref?: FlooCtaHref
  ctaLabel?: FlooCtaLabel
}

const W = 1440
const H = 1036
const STORY = 2600 // scroll distance of the story in design px

// The style of the landing, unchanged: the canvas, the sky, the olive and
// the clay of the accents.
const CSS = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400..500&display=swap');
.fld{--ink:#141414;--btn:#1e1e1e;--olive:#8fa17f;--olive-d:#627e4a;--green:#7d8954;--red:#9b4a4a;--blue:#91ace9;--blue-bg:#e7f0fc;--claude:#d97757}
.fld *{box-sizing:border-box;margin:0;padding:0}
.fld::-webkit-scrollbar{display:none}
.fld-body{width:1440px;font-family:Inter,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;letter-spacing:-.01em;background:#fdfdfd}
.fld .stage{position:sticky;top:0;width:1440px;height:1036px;overflow:hidden}
.fld svg.i{width:1em;height:1em;fill:currentColor;display:block}
.fld .serif{font-family:Newsreader,'Times New Roman',serif;font-variation-settings:'opsz' 72;font-weight:450;letter-spacing:-.05em}
.fld .sky{position:absolute;left:-2px;top:0;width:1412px;height:1001px;background:url(https://cdn.21st.dev/assets/mirror/11/11c45a6d4420c8c16a29142d3752c02cb4036f56744dcbbbd028bbae1dbed0b1.jpg) no-repeat 0 0/1412px 1001px;pointer-events:none}
.fld .nav{position:absolute;inset:0 0 auto 0;height:110px;z-index:5}
.fld .logo{position:absolute;left:44px;top:39px;display:flex;align-items:center;gap:10px;color:#121212;text-decoration:none}
.fld .logo .tile{width:28px;height:28px;display:block;border-radius:8px;box-shadow:0 1px 2px rgba(10,20,30,.12)}
.fld .logo .wm{display:flex;align-items:baseline;gap:1px}
.fld .logo .wm svg{height:19px;width:44.2px;display:block;fill:#121212;transform:translateY(1px)}
.fld .logo .wm span{font-size:20px;font-weight:500;letter-spacing:-.04em;color:#121212;line-height:1}
.fld .pill{position:absolute;left:575px;top:26px;height:56px;padding:4px;display:flex;gap:5px;background:#fff;border-radius:13px;box-shadow:0 1px 2px rgba(20,30,40,.06)}
.fld .pb{width:46px;height:48px;border-radius:10px;display:grid;place-items:center;font-size:14px;color:#151515;cursor:pointer;transition:background .2s}
.fld .pb:hover{background:#f3f3ef}
.fld .pb.on{background:#1b1b1b;color:#fff;font-size:18px}
.fld .pb.soft{background:#f6f6f1}
.fld .wl{position:absolute;left:1243px;top:30px;width:125px;height:48px;border-radius:7px;background:#fff;display:grid;place-items:center;font-size:12.5px;color:#151515;box-shadow:0 1px 2px rgba(20,30,40,.05);cursor:pointer;text-decoration:none}
.fld .msg{position:absolute;background:#f4f4f4;border-radius:9px;padding:9px 11px}
.fld .msg .t{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:600}
.fld .msg .t span{font-weight:400;color:#bdbdbd;font-size:8px}
.fld .msg .t svg{margin-left:auto;width:11px;height:11px;color:#9aa3b5}
.fld .msg p{font-size:10px;margin-top:5px;color:#262626}
.fld .msg p b{font-weight:500;color:#3b55f0}
.fld .lookup{position:absolute;display:flex;align-items:center;gap:4px;height:19px;padding:0 7px;border-radius:9px;background:#fbfdfb;color:#7f9a57;font-size:8.5px;box-shadow:0 0 0 1px #f0f3ec;white-space:nowrap}
.fld .lookup svg{width:9px;height:9px;color:#b9c9a6}
.fld .found{position:absolute;font-size:10px;color:#4a4a4a;background:#fff;border-radius:9px;padding:9px 11px;line-height:1.35}
.fld .found p{overflow:hidden}
.fld .found p+p{margin-top:12px}
.fld-body{height:3636px}
.fld .hero{position:absolute;left:16px;top:16px;width:1408px;height:1000px;border-radius:38px;overflow:hidden;background:#a7cbe0;z-index:2}
.fld .scene{position:absolute;left:0;top:0;width:1408px;height:1000px;transform-origin:50% 100%}
.fld .grass{position:absolute;left:-2px;top:600px;width:1412px;height:401px;background:url(https://cdn.21st.dev/assets/mirror/f0/f0a14beb1df62be62358a7bbc2d92f0f96c1d00acf14fe52683dcebd3fd3e7d0.png) no-repeat 0 0/1412px 401px;z-index:3;pointer-events:none}
.fld .badge{position:absolute;left:0;right:0;margin:0 auto;width:max-content;top:177px;height:29px;padding:0 9px;display:flex;align-items:center;gap:6px;background:#fff;border-radius:4px;font-size:10.5px;color:#161616;white-space:nowrap;z-index:4}
.fld .badge .mk{width:14px;height:14px;background:var(--claude);color:#fff;display:grid;place-items:center;border-radius:2px;font-size:10px}
.fld .mono{font-family:'JetBrains Mono',monospace;font-size:10px;color:#3d4450;letter-spacing:0}
.fld .h1{position:absolute;left:0;right:0;top:239px;text-align:center;font-size:74px;line-height:78px;color:#111;z-index:4}
.fld .h1 span,.fld .h2 span{display:block}
.fld .cta{position:absolute;left:0;right:0;margin:0 auto;top:496px;width:158px;height:58px;border-radius:9px;background:var(--btn);color:#fff;display:grid;place-items:center;font-size:14px;z-index:4;cursor:pointer;text-decoration:none}
.fld .h2{position:absolute;left:0;right:0;top:198px;text-align:center;font-size:50px;line-height:51px;color:#121212;z-index:4;opacity:0}
.fld .crm{position:absolute;left:358px;top:629px;width:686px;height:380px;border-radius:27px;background:rgba(244,245,245,.97);z-index:2;box-shadow:0 20px 50px -30px rgba(30,50,70,.35)}
.fld .who{position:absolute;left:27px;top:26px;height:40px;border-radius:22px;background:#fff;display:flex;align-items:center;gap:8px;padding:0 16px 0 7px}
.fld .who svg{width:25px;height:25px;border-radius:7px}
.fld .who b{display:block;font-size:9.5px;font-weight:600;letter-spacing:-.01em;line-height:1.15}
.fld .who small{display:block;font-size:8.5px;color:#9a9a9a;line-height:1.15}
.fld .board{position:absolute;right:42px;top:40px;display:flex;align-items:center;gap:7px;font-size:25px;letter-spacing:-.03em}
.fld .board em{font-style:normal;color:#b9b9b9}
.fld .board svg{width:11px;height:11px}
.fld .sc{position:absolute;background:#fdfdfd;border-radius:12px}
.fld .s1{left:27px;top:98px;width:235px;height:97px}
.fld .s2{left:27px;top:199px;width:235px;height:140px}
.fld .sc .lb{position:absolute;left:11px;top:11px;font-size:12px;color:#b8b8b8}
.fld .sc .ct{position:absolute;right:11px;top:11px;font-size:12px;color:#a8a8a8}
.fld .num{position:absolute;top:46px;font-size:31px;line-height:1;letter-spacing:-.04em}
.fld .num small{display:block;font-size:8.5px;letter-spacing:0;margin-top:3px}
.fld .n1{left:11px;color:var(--green)}
.fld .n2{left:88px;color:#141414}
.fld .n3{left:166px;color:var(--red)}
.fld .big{position:absolute;left:11px;top:48px;font-size:31px;color:var(--green);letter-spacing:-.04em}
.fld .avs{position:absolute;left:276px;top:98px;width:57px;height:240px;background:#fdfdfd;border-radius:12px}
.fld .avs i{position:absolute;left:16px;width:25px;height:25px;border-radius:50%;background:#262626 center/cover;display:grid;place-items:center;font-size:12px;color:#fff}
.fld .chat{position:absolute;left:344px;top:98px;width:299px;height:240px;background:#fdfdfd;border-radius:12px}
.fld .cur{position:absolute;left:0;top:0;z-index:6;pointer-events:none;opacity:0}
.fld .cur svg{width:16px;height:16px;display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
.fld .cur span{position:absolute;left:13px;top:13px;height:19px;padding:0 7px;border-radius:6px;background:var(--claude);color:#fff;font-size:9.5px;font-weight:500;display:flex;align-items:center;white-space:nowrap}
.fld .hint{position:absolute;left:0;right:0;margin:0 auto;top:930px;width:22px;height:34px;border:2px solid rgba(255,255,255,.9);border-radius:12px;z-index:5;opacity:0}
.fld .hint i{position:absolute;left:50%;top:7px;width:3px;height:7px;margin-left:-1.5px;border-radius:2px;background:#fff;animation:wheel 1.6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes wheel{0%{transform:translateY(0);opacity:0}25%{opacity:1}70%{transform:translateY(9px);opacity:0}100%{opacity:0}}
.fld.still .hint i{animation:none;opacity:1}
.fld .panel{position:absolute;left:16px;top:415px;width:697px;height:601px;border-radius:34px;background:#fafafa;z-index:1;opacity:0}
.fld .tabs{position:absolute;left:0;right:0;top:0;height:92px;border-bottom:1.5px solid #ececec}
.fld .tab{position:absolute;top:36px;cursor:pointer}
.fld .tab b{display:block;font-size:12px;font-weight:400;color:#1a1a1a;transition:color .25s}
.fld .tab small{display:block;margin-top:6px;font-size:10.5px;color:#8d8d8d}
.fld .tab.off b{color:#9c9c9c}
.fld .bar{position:absolute;bottom:-1.5px;height:1.5px;overflow:hidden}
.fld .bar i{position:absolute;inset:0 auto 0 0;width:0;background:var(--olive-d)}
.fld .copy{position:absolute;left:33px;top:350px}
.fld .copy h3{position:relative;top:9px;font-size:50px;line-height:1;color:#111}
.fld .copy p{margin-top:32px;font-size:14px;line-height:18px;color:#3c3c3c;letter-spacing:-.005em}
.fld .copy a{position:absolute;left:0;top:158px;height:58px;padding:0 30px;border-radius:9px;background:var(--btn);color:#fff;display:grid;place-items:center;font-size:14px;white-space:nowrap;cursor:pointer}
.fld .pic{position:absolute;left:727px;top:415px;width:697px;height:601px;border-radius:38px;overflow:hidden;z-index:1;background:#b8d4e2;opacity:0}
.fld .rock,.fld .rockfg{position:absolute;left:0;width:698px;background-repeat:no-repeat;transform-origin:50% 100%}
.fld .rock{top:0;height:601px;background-image:url(https://cdn.21st.dev/assets/mirror/eb/ebbd2f311e36e48571c9f30f9933d22ba17cca7a3b5f6d3c1a4b52462fc58ccb.jpg);background-size:698px 601px}
.fld .rockfg{top:300px;height:301px;background-image:url(https://cdn.21st.dev/assets/mirror/92/92138436e33b5d007103fb5d96f1c0d53a7634b625d8ca85f5f52bc48a7afe7c.png);background-size:698px 301px;z-index:3;pointer-events:none}
.fld .glass{position:absolute;left:187px;top:85px;width:351px;height:345px;border-radius:24px;background:rgba(246,248,248,.82);backdrop-filter:blur(14px);z-index:2;box-shadow:0 20px 50px -30px rgba(30,50,70,.35)}
.fld .ch{position:absolute;left:20px;top:23px;height:41px;padding:0 7px;display:flex;align-items:center;gap:8px;background:#f9f9f9;border-radius:9px;box-shadow:0 0 0 1px #f1f1f1}
.fld .ch span{width:26px;height:26px;border-radius:6px;display:grid;place-items:center;font-size:11px;color:#161616}
.fld .ch span.on{background:#1b1b1b;color:#fff}
.fld .gav{position:absolute;left:22px;top:89px;width:31px;height:31px;border-radius:50%;background:#ddd center/cover;box-shadow:0 0 0 2px #fff}
.fld .gav::after{content:"";position:absolute;right:-1px;top:1px;width:7px;height:7px;border-radius:50%;background:#7cc36a;box-shadow:0 0 0 1.5px #fff}
.fld .ints{position:absolute;left:140px;top:92px;width:416px;display:grid;grid-template-columns:1fr 1fr;gap:6px;z-index:2}
.fld .int{height:68px;border-radius:5px;background:rgba(255,255,255,.93);display:flex;align-items:center;gap:12px;padding:0 13px;box-shadow:0 1px 2px rgba(30,50,80,.05)}
.fld .int .ic{width:40px;height:40px;border-radius:8px;background:var(--blue-bg);color:var(--blue);display:grid;place-items:center;font-size:19px}
.fld .int b{display:block;font-size:13.5px;font-weight:500;letter-spacing:-.02em}
.fld .int small{display:block;font-size:12.5px;color:#a4a4a4;margin-top:2px}
.fld .wire{position:absolute;left:347px;top:316px;width:1px;height:35px;background:linear-gradient(#c9d6ef,#e9d6c9);z-index:2;transform-origin:50% 0}
.fld .ai{position:absolute;left:261px;top:351px;width:171px;height:53px;border-radius:11px;padding:2px;background:linear-gradient(90deg,#b9cdf5,#f3cdb4);z-index:2}
.fld .ai div{height:100%;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;gap:16px}
.fld .ai span{width:34px;height:34px;display:grid;place-items:center;font-size:21px;color:#151515}
.fld .ai span.cl{color:var(--claude)}
.fld{position:relative;width:100%;height:100vh;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain;background:#fdfdfd}
.fld-body{margin:0 auto;position:relative}
.fld .stage{top:var(--st,0px)}`

// The icons of the landing: the eye of NVIDIA, the tools of the company and
// the marks of the story.
const SYMBOLS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><symbol id="grid" viewBox="0 0 24 24"><path fill="currentColor" d="M9.324 13.026c.984.16 1.637 1.005 1.676 1.974v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819H5c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614v-4c.046-1.146.854-1.954 2-2h4Zm10 0c.984.16 1.637 1.005 1.676 1.974v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819h-4c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614v-4c.046-1.146.854-1.954 2-2h4Zm-10-10C10.308 3.186 10.961 4.031 11 5v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819H5c-.43-.017-.83-.129-1.181-.386C3.293 10.229 3.026 9.641 3 9V5c.046-1.146.854-1.954 2-2h4Zm10 0C20.308 3.186 20.961 4.031 21 5v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819h-4c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614V5c.046-1.146.854-1.954 2-2h4Z"/></symbol><symbol id="user" viewBox="0 0 24 24"><path fill="currentColor" d="M12.79 13.025a12.3 12.3 0 0 1 3.606.779c1.904.726 4.977 2.658 4.571 5.104c-.131.79-.664 1.414-1.326 1.83c-.949.597-2.11.836-3.2.997c-1.156.171-2.327.232-3.494.256c-1.793.036-3.611.007-5.388-.256c-1.381-.204-3.192-.585-4.079-1.787c-1.005-1.362-.278-2.97.769-4.046c2.098-2.155 5.616-3.062 8.541-2.877m-.279-10.999a5 5 0 0 1 2.669 1.116a5 5 0 0 1 1.595 2.371c1.06 3.412-1.737 6.821-5.286 6.461a5 5 0 0 1-2.669-1.116a5 5 0 0 1-1.595-2.371c-1.06-3.412 1.737-6.821 5.286-6.461"/></symbol><symbol id="chat" viewBox="0 0 24 24"><path fill="currentColor" d="M13.209 3.026a9.5 9.5 0 0 1 4.464 1.505c6.242 4.059 5.583 13.444-1.168 16.586c-1.264.588-2.616.857-4.005.883H6a3.2 3.2 0 0 1-1.168-.236C3.705 21.288 3.04 20.201 3 19v-6.5c.017-.933.132-1.848.402-2.744c1.279-4.249 5.386-7.056 9.807-6.73M10 14c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h2c.383-.022.725-.206.898-.56a1 1 0 0 0 0-.88c-.173-.354-.515-.538-.898-.56Zm0-4c-1.205.069-1.363 1.709-.229 1.974L10 12h5c.46-.026.865-.305.974-.771c.15-.645-.344-1.193-.974-1.229Z"/></symbol><symbol id="dl" viewBox="0 0 24 24"><path fill="currentColor" d="M5.006 19.994h13.988l.006-.051V16l.034-.259a1.01 1.01 0 0 1 1.466-.607c.322.186.476.506.5.866v4c-.027.721-.385 1.384-1.024 1.742A2.1 2.1 0 0 1 19 22H5a2.3 2.3 0 0 1-.566-.085C3.575 21.662 3.032 20.878 3 20v-4c.03-.451.288-.844.741-.966c.656-.176 1.217.327 1.259.966v3.943ZM11 13.243V3c.036-.543.428-1 1-1s.964.457 1 1v10.243l2.535-2.536l.208-.159a1.01 1.01 0 0 1 1.466.607c.096.36-.021.695-.259.966l-4.243 4.243c-.204.179-.429.293-.707.293s-.503-.114-.707-.293L7.05 12.121c-.238-.271-.355-.606-.259-.966a1.01 1.01 0 0 1 1.466-.607l.207.159Z"/></symbol><symbol id="loader" viewBox="0 0 24 24"><defs><linearGradient id="SVGf3T1bePZ" x1="12" x2="12" y1="21" y2="3" gradientUnits="userSpaceOnUse"><stop offset=".05" stop-color="currentColor" stop-opacity=".55"/><stop offset=".3" stop-color="currentColor" stop-opacity=".85"/><stop offset="1" stop-color="currentColor"/></linearGradient><linearGradient id="SVGoaA2CiVK" x1="13" x2="13" y1="21" y2="3" gradientUnits="userSpaceOnUse"><stop offset=".05" stop-color="currentColor" stop-opacity=".55"/><stop offset=".45" stop-color="currentColor" stop-opacity=".15"/><stop offset=".823" stop-color="currentColor" stop-opacity=".05"/></linearGradient></defs><path fill="url(#SVGf3T1bePZ)" d="M2 12c0 5.523 4.477 10 10 10v-2a8 8 0 1 1 0-16a1 8 0 1 0 0-2q-.563 0-1.11.06C5.889 2.615 2 6.853 2 12"/><path fill="url(#SVGoaA2CiVK)" d="M20 12a8 8 0 0 1-8 8v2c5.523 0 10-4.477 10-10a9.97 9.970 0 0 0-2.778-6.917a1 1 0 0 0-1.444 1.384A7.97 7.97 0 0 1 20 12"/></symbol><symbol id="globe" viewBox="0 0 24 24"><path fill="currentColor" d="M18.809 19.325a10.07 10.07 0 0 1-9.827 2.212c-3.578-1.131-6.289-4.283-6.864-7.992a10.1 10.1 0 0 1 .597-5.266a10.04 10.04 0 0 1 6.267-5.816a10.1 10.1 0 0 1 4.563-.345a10 10 0 0 1 3.503 1.247c5.773 3.381 6.663 11.402 1.761 15.96m-8.888-5.379c-2.261-.276-4.022-.919-5.911-2.199-.173 4.506 3.632 8.42 8.171 8.245-1.35-1.901-1.971-3.746-2.26-6.046m10.062-2.359c-2.535 1.425-5.163 2.123-8.043 2.384c.257 2.054 1.051 4.142 2.522 5.641c.548-.196 1.071-.409 1.575-.704c2.613-1.53 4.062-4.318 3.946-7.321m-8.089.38c2.065-.187 4.066-.672 5.958-1.536a14 14 0 0 0 1.745-.933c-.891-2.488-2.571-4.191-5.063-5.084c-1.287 1.736-1.982 3.868-2.404 5.966a12 12 0 0 0-.236 1.587M4.396 9.516a10.36 10.36 0 0 0 5.496 2.412c.064-.946.245-1.879.465-2.8c.426-1.786 1.055-3.55 2.034-5.112c-2.992-.115-5.776 1.348-7.299 3.947c-.291.497-.503 1.013-.696 1.553"/></symbol><symbol id="mcp" viewBox="0 0 24 24"><path fill="currentColor" d="M11.471 4.149c.691.161 1.169.652 1.422 1.299l.806 2.361c.162.434.365.834.655 1.198c.378.474.863.86 1.41 1.12l.427.174l2.361.806c.254.099.413.17.626.341c.862.692.967 2.045.24 2.873c-.239.273-.532.441-.866.572c-1.322.515-2.851.718-3.896 1.763a4 4 0 0 0-.783 1.108l-.174.428l-.806 2.36c-.341.875-1.092 1.421-2.051 1.348c-.825-.063-1.441-.595-1.735-1.348l-.806-2.36a4.3 4.3 0 0 0-.655-1.199a4 4 0 0 0-1.41-1.12l-.428-.174l-2.36-.806c-.254-.099-.413-.17-.626-.341c-.862-.692-.968-2.045-.24-2.873c.239-.273.532-.441.866-.572c1.322-.514 2.851-.718 3.896-1.763c.322-.321.588-.698.783-1.108l.174-.427c.252-.647.731-1.138 1.421-1.299c.309-.073.635-.073.943 0m8.826-.446l1.026.351c.328.131.58.383.655.737a1.005 1.005 0 0 1-.464 1.067l-.191.088l-1.026.351l-.351 1.026l-.088.191c-.141.236-.38.407-.649.464l-.088.191c-.27.057-.508-.114-.649-.464l-.088-.191c-.141-.236-.38-.407-.649-.464l-.191-.088a1.005 1.005 0 0 1-.464-.649a1.005 1.005 0 0 1 .064-.614c.116-.263.328-.436.591-.541l.351-1.026c.254-.099.413-.17.626-.341c.862-.692.968-2.045.24-2.873c-.239-.273-.532-.441-.866-.572c-1.322-.514-2.851-.718-3.896-1.763c-.322-.321-.588-.698-.783-1.108l-.174-.427c-.252-.647-.731-1.138-1.421-1.299a1 1 0 0 0-1.444-1.384A7.97 7.97 0 0 1 20 12"/></symbol><symbol id="github" viewBox="0 0 24 24"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12c0 5.303 3.438 9.8 8.205 11.385c.6.113.82-.258.82-.577c0-.285-.01-1.04-.015-2.04c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.07 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.76-1.605c-2.665-.3-5.466-1.332-5.466-5.93c0-1.31.465-2.38 1.235-3.22c-.135-.303-.54-1.523.105-3.176c0 0 1.005-.322 3.3 1.23c.96-.267 1.98-.399 3-.405c1.02.006 2.04.138 3 .405c2.28-1.552 3.285-1.23 3.285-1.23c.645 1.653.24 2.873.12 3.176c.765.84 1.23 1.91 1.23 3.22c0 4.61-2.805 5.625-5.475 5.92c.42.36.81 1.096.81 2.22c0 1.606-.015 2.896-.015 3.286c0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></symbol><symbol id="gmail" viewBox="0 0 24 24"><path fill="currentColor" d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64L12 9.548l6.545-4.91l1.528-1.145C21.69 2.28 24 3.434 24 5.457"/></symbol><symbol id="slack" viewBox="0 0 24 24"><path fill="currentColor" d="M5.042 15.165a2.53 2.53 0 0 1-2.52 2.523A2.53 2.53 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52a2.527 2.527 0 0 1 2.521 2.52v6.313A2.53 2.53 0 0 1 8.834 24a2.53 2.53 0 0 1-2.521-2.522zM8.834 5.042a2.53 2.53 0 0 1-2.521-2.52A2.53 2.53 0 0 1 8.834 0a2.53 2.53 0 0 1 2.521 2.522v2.52zm0 1.271a2.53 2.53 0 0 1 2.521 2.521a2.53 2.53 0 0 1-2.521 2.521H2.522A2.53 2.53 0 0 1 0 8.834a2.53 2.53 0 0 1 2.522-2.521zm10.122 2.521a2.53 2.53 0 0 1 2.522 2.521a2.53 2.53 0 0 1 2.522 2.521h-2.522zm-1.268 0a2.53 2.53 0 0 1-2.523 2.521a2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.53 2.53 0 0 1 2.523 2.522zm-2.523 10.122a2.53 2.53 0 0 1 2.523 2.522A2.53 2.53 0 0 1 15.165 24a2.53 2.53 0 0 1-2.52-2.522v-2.522zm0-1.268a2.53 2.53 0 0 1-2.52-2.523a2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.53 2.53 0 0 1-2.522 2.523z"/></symbol><symbol id="plane" viewBox="0 0 24 24"><path fill="currentColor" d="M0 5.358a.854.854 0 0 1 1.235-.767L6.134 7.05v5.768c0 .81.456 1.553 1.179 1.915l4.42 2.218v1.692a.853.853 0 0 1-1.235.766L1.18 14.732A2.14 2.14 0 0 1 0 12.817zm6.134 0a.853.854 0 0 1 1.235-.766l4.898 2.458v5.768c0 .81.457 1.552 1.18 1.915l4.42 2.218v1.692a.853.853 0 0 1 1.235.765l-4.899-2.457v-5.769a1 1 0 0 0-1.179-1.914L6.134 7.05zm6.133 0a.853.854 0 0 1 1.235-.766l9.319 4.676A2.14 2.14 0 0 1 24 11.182v7.46a.853.853 0 0 1-1.235.766l-4.899-2.457v-5.769a1 1 0 0 0-1.179-1.914l-4.42-2.218z"/></symbol><symbol id="nvidia" viewBox="0 0 24 24"><path fill="currentColor" d="M8.948 8.798v-1.43a6.7 6.7 0 0 1 .424-.018c3.922-.124 6.493 3.374 6.493 3.374s-2.774 3.851-5.75 3.851c-.398 0-.787-.062-1.158-.185v-4.346c1.528.185 1.837.857 2.747 2.385l2.04-1.714s-1.492-1.952-4-1.952a6.016 6.016 0 0 0-.796.035m0-4.735v2.138l.424-.027c5.45-.185 9.01 4.47 9.01 4.47s-4.08 4.964-8.33 4.964c-.37 0-.733-.035-1.095-.097v1.325c.3.035.61.062.91.062 3.957 0 6.82-2.023 9.593-4.408.459.371 2.34 1.263 2.73 1.652-2.633 2.208-8.772 3.984-12.253 3.984-.335 0-.653-.018-.971-.053v1.864H24V4.06H8.948z"/></symbol><symbol id="yuta" viewBox="0 0 24 24"><path fill="#fafafa" d="M5.4 3.6h3.1l3.5 6.1 3.5-6.1h3.1L12 15.2v5.2H8.9v-5.2z"/></symbol></defs></svg>`

type Story = {
  ctaHref: FlooCtaHref
  ctaLabel: FlooCtaLabel
}

// The markup of the landing. The two values that come from the outside are
// the paths and the labels of the platform: they never carry user data.
const markup = ({ ctaHref, ctaLabel }: Story) => `${SYMBOLS}
<div class="stage">
  <section class="hero" id="hero">
    <div class="scene" id="scene">
      <div class="sky"></div>
      <div class="crm" id="crm">
        <div class="who"><svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6.5" fill="#0b0b0f"/><path fill="#fafafa" d="M5.4 3.6h3.1l3.5 6.1 3.5-6.1h3.1L12 15.2v5.2H8.9v-5.2z"/></svg><div><b>AI Slaves</b><small>Yuta Corporation</small></div></div>
        <div class="board"><em>Page:</em>Chat<svg class="i"><use href="#dl"/></svg></div>
        <div class="sc s1"><span class="lb">Agents</span><span class="ct">23</span>
          <div class="num n1">12<small>in production</small></div>
          <div class="num n2">10<small>in review</small></div>
          <div class="num n3">1<small>draft</small></div>
        </div>
        <div class="sc s2"><span class="lb">Questions</span><span class="ct">today</span><div class="big">1 284</div></div>
        <div class="avs">
          <i style="top:15px;background-image:url(https://cdn.21st.dev/assets/mirror/d7/d7688bfc40ae67da07b7207e664088272bf37f3040721dbd5aeb7b053a782905.jpg)"></i>
          <i style="top:53px;background:var(--claude)"><svg class="i"><use href="#nvidia"/></svg></i>
          <i style="top:91px;background:#121212;font-size:11px"><svg class="i"><use href="#cursor"/></svg></i>
          <i style="top:129px;background-image:url(https://cdn.21st.dev/assets/mirror/04/048c808c9e170731ef446bfddeb50783e17163766956cdebbc189c4bef287e7a.jpg)"></i>
        </div>
        <div class="chat">
          <div class="msg" style="left:14px;top:15px;width:268px"><div class="t">Tiavina <span>#sales</span><svg class="i"><use href="#chat"/></svg></div><p><b>@agent</b> show me the quarterly sales</p></div>
          <div class="lookup" style="right:17px;top:72px"><svg class="i" id="spin"><use href="#loader"/></svg>NVIDIA NIM answering</div>
          <div class="found" id="found" style="left:56px;top:100px;width:226px"><p>Done ✅</p><p>A table, with the sources.</p><p>Every exchange is saved. Restore any of them.</p></div>
        </div>
        <div class="cur" id="cur"><svg viewBox="0 0 16 16"><path d="M2 1.5l11.5 6.2-5.2 1.3-2.4 4.9z" fill="#d97757" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg><span>NVIDIA NIM</span></div>
      </div>
      <div class="grass"></div>
    </div>

    <nav class="nav" id="nav"><a class="logo" id="logo" href="/"><svg class="tile" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.5" fill="#0b0b0f"/><path fill="#fafafa" d="M5.4 3.6h3.1l3.5 6.1 3.5-6.1h3.1L12 15.2v5.2H8.9v-5.2z"/></svg><span class="wm"><span>AI Slaves</span></span></a><div class="pill"><a class="pb on" href="/chat" aria-label="The chat"><svg class="i"><use href="#grid"/></svg></a><a class="pb" href="https://yuta-corp-mg.vercel.app" aria-label="The website of Yuta Corporation"><svg class="i"><use href="#globe"/></svg></a><a class="pb" href="https://github.com/yuta-corp/ai-slaves" aria-label="The source code"><svg class="i"><use href="#github"/></svg></a><a class="pb" href="mailto:contact@yuta-corp.mg" aria-label="Write to Yuta Corporation"><svg class="i"><use href="#gmail"/></svg></a><a class="pb soft" href="/sign-in" aria-label="Sign in"><svg class="i"><use href="#user"/></svg></a></div><a class="wl" href="${ctaHref}">${ctaLabel}</a></nav>

    <div class="badge" id="badge">Powered by <span class="mk"><svg class="i"><use href="#nvidia"/></svg></span><span class="mono">NVIDIA NIM</span></div>
    <h1 class="h1 serif" id="h1"><span>The AI workspace</span><span>of Yuta Corporation.</span><span>One platform, every agent.</span></h1>
    <a class="cta" id="cta" href="${ctaHref}">${ctaLabel}</a>
    <div class="hint" id="hint"><i></i></div>
    <h2 class="h2 serif" id="h2"><span>Your agent,</span><span>working for the company.</span></h2>
  </section>

  <section class="panel" id="panel">
    <div class="tabs" id="tabs">
      <div class="tab" id="tab0" style="left:33px"><b>Chat</b><small>NIM, OpenUI, Tavily</small></div>
      <div class="tab off" id="tab1" style="left:207px"><b>Connectors</b><small>Jira, Mail, GitHub</small></div>
      <div class="tab off" style="left:376px"><b>Members</b><small>Roles and access</small></div>
      <div class="tab off" style="left:527px"><b>History</b><small>Every exchange saved</small></div>
      <div class="bar" id="bar0" style="left:0;width:191px"><i></i></div>
      <div class="bar" id="bar1" style="left:191px;width:172px"><i></i></div>
      <div class="bar" style="left:363px;width:151px"><i></i></div>
      <div class="bar" style="left:514px;width:183px"><i></i></div>
    </div>
    <div class="copy" id="copyA">
      <h3 class="serif">Chat</h3>
      <p>Ask anything. The answer comes back as a live interface,<br>drawn by the browser from the program the model writes.</p>
      <a href="${ctaHref}">Open the chat</a>
    </div>
    <div class="copy" id="copyB">
      <h3 class="serif">Connectors</h3>
      <p>Mail, calendar, GitHub, Jira: the agents of the company<br>work on the tickets and answer in one place.</p>
      <a style="padding:0 36px" href="${ctaHref}">See the platform</a>
    </div>
  </section>

  <section class="pic" id="pic">
    <div class="rock" id="rock"></div>
    <div class="glass" id="glass">
      <div class="ch"><span class="on"><svg class="i"><use href="#nvidia"/></svg></span><span><svg class="i"><use href="#globe"/></svg></span><span><svg class="i"><use href="#mcp"/></svg></span><span><svg class="i"><use href="#github"/></svg></span><span><svg class="i"><use href="#slack"/></svg></span></div>
      <span class="gav" style="background-image:url(https://cdn.21st.dev/assets/mirror/93/93a1ee3f10b9da51ac1432f03a0680fa3016b4a2eb6659aef46c25df091ab930.jpg)"></span>
      <div class="msg" id="gmsg" style="left:58px;top:89px;width:269px;background:#fff"><div class="t">Tiavina <span>#sales</span><svg class="i"><use href="#chat"/></svg></div><p><b>@agent</b> the sales, with the web.</p></div>
      <div class="lookup" id="glook" style="right:24px;top:145px"><svg class="i" id="spin2"><use href="#loader"/></svg>Reading 2 references</div>
      <div class="found" id="gfound" style="left:103px;top:174px;width:224px"><p>Done ✅</p><p>A table, the sources, and the next step.</p><p>Want a weekly report too?</p></div>
    </div>
    <div id="intg">
      <div class="ints">
        <div class="int"><span class="ic"><svg class="i"><use href="#plane"/></svg></span><div><b>Jira</b><small>Tickets and projects</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#gmail"/></svg></span><div><b>Mail</b><small>Inbox and threads</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#github"/></svg></span><div><b>GitHub</b><small>Repositories and reviews</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#slack"/></svg></span><div><b>Chat</b><small>Messages of the team</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#globe"/></svg></span><div><b>Web</b><small>Fresh sources</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#mcp"/></svg></span><div><b>MCP</b><small>Tools of the company</small></div></div>
      </div>
      <div class="wire" id="wire"></div>
      <div class="ai" id="ai"><div><span class="cl"><svg class="i"><use href="#nvidia"/></svg></span><span><svg class="i"><use href="#globe"/></svg></span><span><svg class="i"><use href="#mcp"/></svg></span></div></div>
    </div>
    <div class="rockfg" id="rockfg"></div>
  </section>
</div>`

// The story: the sky opens, the headline lands, then the scroll folds the
// hero into a header and plays the demo of the agents.
function run(root: HTMLElement, scroller: HTMLElement) {
  const byId = (id: string) => root.querySelector<HTMLElement>(`#${id}`)
  const all = (query: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(query))
  const kids = (el: HTMLElement | null) =>
    Array.from(el?.children ?? []) as HTMLElement[]

  const hero = byId("hero")
  const scene = byId("scene")
  const nav = byId("nav")
  const logo = byId("logo")
  const badge = byId("badge")
  const h1 = byId("h1")
  const h1s = kids(h1)
  const cta = byId("cta")
  const hint = byId("hint")
  const crm = byId("crm")
  const cur = byId("cur")
  const spin = byId("spin")
  const found = byId("found")
  const fps = kids(found)
  const h2 = byId("h2")
  const h2s = kids(h2)
  const panel = byId("panel")
  const tabs = byId("tabs")
  const tab0 = byId("tab0")
  const tab1 = byId("tab1")
  const bar0 = byId("bar0")?.firstElementChild as HTMLElement | null
  const bar1 = byId("bar1")?.firstElementChild as HTMLElement | null
  const copyA = byId("copyA")
  const copyB = byId("copyB")
  const pic = byId("pic")
  const rock = byId("rock")
  const rockfg = byId("rockfg")
  const glass = byId("glass")
  const gmsg = byId("gmsg")
  const glook = byId("glook")
  const spin2 = byId("spin2")
  const gfound = byId("gfound")
  const gfs = kids(gfound)
  const ints = all(".int")
  const wire = byId("wire")
  const ai = byId("ai")

  if (
    !hero ||
    !scene ||
    !nav ||
    !logo ||
    !badge ||
    !cta ||
    !hint ||
    !crm ||
    !cur ||
    !spin ||
    !h2 ||
    !panel ||
    !tabs ||
    !tab0 ||
    !tab1 ||
    !bar0 ||
    !bar1 ||
    !copyA ||
    !copyB ||
    !pic ||
    !rock ||
    !rockfg ||
    !glass ||
    !gmsg ||
    !glook ||
    !spin2 ||
    !gfound ||
    !wire ||
    !ai
  ) {
    return () => {}
  }

  const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
  const p = (t: number, a: number, b: number) => cl((t - a) / (b - a))
  const eo = (x: number) => 1 - Math.pow(1 - x, 3)
  const eio = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  const blur = (el: HTMLElement, k: number, amt = 14, dy = 0, o?: number) => {
    el.style.opacity = (o == null ? k : k * o).toFixed(3)
    el.style.filter = `blur(${((1 - k) * amt).toFixed(2)}px)`
    el.style.transform = `translateY(${((1 - k) * 10 + dy).toFixed(2)}px)`
  }
  const reveal = (el: HTMLElement, k: number) => {
    el.style.opacity = k.toFixed(3)
    el.style.maxHeight = `${(k * 40).toFixed(1)}px`
    el.style.marginTop = el.previousElementSibling
      ? `${(k * 12).toFixed(1)}px`
      : "0"
    el.style.filter = `blur(${((1 - k) * 4).toFixed(2)}px)`
  }

  const INTRO = 2.6
  const SPLIT = 0.74

  // t: seconds since load (plays once); s: scroll progress 0..1 through the
  // whole story
  const render = (t: number, s: number) => {
    /* ---- load: the sky opens, nav, badge, headline line by line, CTA, the
       card rises behind the grass ---- */
    const grow = eo(p(t, 0.1, 0.9))
    const collapse = eio(p(s, 0.2, 0.32))
    hero.style.height = `${(1000 * grow - 636 * collapse).toFixed(1)}px`
    nav.style.opacity = eo(p(t, 0.72, 1)).toFixed(3)
    logo.style.transform = `scale(${(0.86 + 0.14 * eo(p(t, 0.72, 1.15))).toFixed(3)})`
    /* ---- scroll 1: the copy lifts away, the card climbs out of the grass
       while the agent replies ---- */
    const out = 1 - eio(p(s, 0.015, 0.1))
    const lift = -110 * eio(p(s, 0, 0.12))
    blur(badge, eo(p(t, 0.95, 1.3)), 14, lift * 1.2, out)
    blur(h1s[0], eo(p(t, 1.1, 1.65)), 14, lift, out)
    blur(h1s[1], eo(p(t, 1.32, 1.87)), 14, lift * 0.9, out)
    blur(h1s[2], eo(p(t, 1.55, 2.1)), 14, lift * 0.8, out)
    blur(cta, eo(p(t, 1.85, 2.25)), 14, lift * 0.7, out)
    const up = eo(p(t, 1.3, 2.05))
    const climb = eio(p(s, 0.02, 0.13))
    const sink = eio(p(s, 0.17, 0.24))
    crm.style.transform = `translateY(${(150 * (1 - up) - 250 * climb + 330 * sink).toFixed(1)}px) scale(${(1 + climb * 0.04).toFixed(4)})`
    crm.style.opacity = (up * (1 - p(s, 0.2, 0.25))).toFixed(3)
    scene.style.transform = `scale(${(1 + 0.045 * climb * (1 - collapse)).toFixed(4)})`
    reveal(fps[1], eo(p(s, 0.07, 0.1)))
    reveal(fps[2], eo(p(s, 0.1, 0.13)))
    spin.style.transform = `rotate(${(s * 2400).toFixed(0)}deg)`
    const ck = eio(p(s, 0.05, 0.16))
    cur.style.opacity = (eo(p(s, 0.04, 0.07)) * (1 - p(s, 0.17, 0.2))).toFixed(
      3
    )
    cur.style.transform = `translate(${(612 - 92 * ck).toFixed(1)}px,${(40 + 266 * ck).toFixed(1)}px)`
    hint.style.opacity = (p(t, 2.2, 2.6) * (1 - p(s, 0, 0.015))).toFixed(3)
    /* ---- scroll 2: the hero folds into the header band, the second headline
       arrives ---- */
    h2.style.opacity = s > 0.27 ? "1" : "0"
    blur(h2s[0], eo(p(s, 0.28, 0.33)))
    blur(h2s[1], eo(p(s, 0.3, 0.35)))
    const pk = eo(p(s, 0.32, 0.4))
    pic.style.opacity = pk.toFixed(3)
    pic.style.filter = `blur(${((1 - pk) * 10).toFixed(2)}px) brightness(${(1 + (1 - pk) * 0.25).toFixed(3)})`
    panel.style.opacity = eo(p(s, 0.34, 0.4)).toFixed(3)
    tabs.style.opacity = eo(p(s, 0.36, 0.42)).toFixed(3)
    /* ---- scroll 3: the Chat tab, the request, the agent reads, replies ---- */
    const sw = eio(p(s, SPLIT - 0.035, SPLIT + 0.035))
    const ak = eo(p(s, 0.38, 0.44))
    copyA.style.opacity = (ak * (1 - sw)).toFixed(3)
    copyA.style.transform = `translateY(${((1 - ak) * 10 - sw * 14).toFixed(1)}px)`
    copyA.style.filter = `blur(${((1 - ak) * 6 + sw * 8).toFixed(2)}px)`
    copyB.style.opacity = sw.toFixed(3)
    copyB.style.transform = `translateY(${((1 - sw) * 14).toFixed(1)}px)`
    copyB.style.filter = `blur(${((1 - sw) * 8).toFixed(2)}px)`
    tab0.classList.toggle("off", sw > 0.5)
    tab1.classList.toggle("off", sw <= 0.5)
    const gk = eo(p(s, 0.4, 0.47))
    const go = 1 - sw
    glass.style.opacity = (gk * go).toFixed(3)
    glass.style.transform = `translateY(${((1 - gk) * 16).toFixed(1)}px) scale(${(0.97 + gk * 0.03 - sw * 0.03).toFixed(4)})`
    glass.style.filter = `blur(${((1 - gk) * 8 + sw * 8).toFixed(2)}px)`
    blur(gmsg, eo(p(s, 0.45, 0.49)), 6, -2)
    blur(glook, eo(p(s, 0.5, 0.53)), 6, -4)
    const fk = eo(p(s, 0.54, 0.58))
    gfound.style.opacity = fk.toFixed(3)
    gfound.style.transform = `translateY(${((1 - fk) * 8).toFixed(1)}px)`
    reveal(gfs[1], eo(p(s, 0.59, 0.63)))
    reveal(gfs[2], eo(p(s, 0.64, 0.68)))
    spin2.style.transform = `rotate(${(s * 2400).toFixed(0)}deg)`
    /* ---- scroll 4: the Connectors tab, the tools stagger in, then the model
       card ---- */
    ints.forEach((el, i) => {
      const k = eo(p(s, SPLIT + 0.02 + i * 0.022, SPLIT + 0.09 + i * 0.022))
      el.style.opacity = k.toFixed(3)
      el.style.transform = `translateY(${((1 - k) * 14).toFixed(1)}px) scale(${(0.96 + k * 0.04).toFixed(4)})`
      el.style.filter = `blur(${((1 - k) * 6).toFixed(2)}px)`
    })
    const wk = eo(p(s, 0.9, 0.94))
    wire.style.opacity = wk.toFixed(3)
    wire.style.transform = `scaleY(${wk.toFixed(3)})`
    const mk = eo(p(s, 0.92, 0.98))
    ai.style.opacity = mk.toFixed(3)
    ai.style.transform = `translateY(${((1 - mk) * 10).toFixed(1)}px)`
    ai.style.filter = `blur(${((1 - mk) * 6).toFixed(2)}px)`
    bar0.style.width = `${(p(s, 0.4, SPLIT) * 100).toFixed(2)}%`
    bar0.style.background = sw > 0.5 ? "var(--olive)" : "var(--olive-d)"
    bar1.style.width = `${(p(s, SPLIT, 1) * 100).toFixed(2)}%`
    const rz = `scale(${(1 + 0.04 * p(s, 0.4, 1)).toFixed(4)})`
    rock.style.transform = rz
    rockfg.style.transform = rz
  }

  if (navigator.webdriver) {
    root.classList.add("still")
    render(9, 0)
    return () => {}
  }

  const t0 = performance.now()
  let sT = 0
  let sC = 0
  let raf = 0

  const max = () => Math.max(1, scroller.scrollHeight - scroller.clientHeight)
  const tick = (now: number) => {
    const t = (now - t0) / 1000
    sT = cl(scroller.scrollTop / max())
    sC += (sT - sC) * 0.12
    if (Math.abs(sT - sC) < 0.0003) {
      sC = sT
    }
    render(t, sC)
    raf = t < INTRO || sC !== sT ? requestAnimationFrame(tick) : 0
  }
  const wake = () => {
    if (!raf) {
      raf = requestAnimationFrame(tick)
    }
  }

  scroller.addEventListener("scroll", wake, { passive: true })
  window.addEventListener("resize", wake)

  // the tabs jump the scroll to their part of the story
  const go = (s: number) =>
    scroller.scrollTo({ top: s * max(), behavior: "smooth" })
  tab0.onclick = () => go(0.66)
  tab1.onclick = () => go(1)

  raf = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(raf)
    scroller.removeEventListener("scroll", wake)
    window.removeEventListener("resize", wake)
    tab0.onclick = null
    tab1.onclick = null
  }
}

export function FlooLandingScroll({
  className = "",
  ctaHref = "/sign-up",
  ctaLabel = "Get started",
}: FlooLandingScrollProps) {
  const box = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    const pg = page.current
    if (!el || !pg) {
      return
    }
    const fit = () => {
      const z = Math.min(el.clientWidth / W, el.clientHeight / H) || 1
      const vh = el.clientHeight / z
      pg.style.zoom = String(z)
      pg.style.height = `${STORY + Math.max(vh, H)}px`
      pg.style.setProperty("--st", `${Math.max(0, (vh - H) / 2)}px`)
    }
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    fit()
    const stop = run(el, el)
    return () => {
      stop()
      ro.disconnect()
    }
  }, [])

  return (
    <div ref={box} className={`fld ${className}`}>
      <style>{CSS}</style>
      <div
        ref={page}
        className="fld-body"
        dangerouslySetInnerHTML={{ __html: markup({ ctaHref, ctaLabel }) }}
      />
    </div>
  )
}

export default FlooLandingScroll
