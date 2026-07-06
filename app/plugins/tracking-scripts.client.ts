export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public
  const { hasConsent, allowsMarketing } = useCookieConsent()

  const loaded = new Set<string>()

  function appendScript(id: string, src: string, onLoad?: () => void) {
    if (!import.meta.client || loaded.has(id) || document.getElementById(id)) return
    const script = document.createElement('script')
    script.id = id
    script.async = true
    script.src = src
    if (onLoad) script.addEventListener('load', onLoad, { once: true })
    document.head.appendChild(script)
    loaded.add(id)
  }

  function appendInlineScript(id: string, code: string) {
    if (!import.meta.client || loaded.has(id) || document.getElementById(id)) return
    const script = document.createElement('script')
    script.id = id
    script.textContent = code
    document.head.appendChild(script)
    loaded.add(id)
  }

  function loadGa4() {
    const measurementId = String(config.ga4MeasurementId || '').trim()
    if (!measurementId || !hasConsent('analytics')) return

    appendScript('ozero-ga4', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`)
    appendInlineScript('ozero-ga4-init', `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('consent', 'update', { analytics_storage: 'granted', ad_storage: 'denied' });
gtag('config', '${measurementId}', { anonymize_ip: true });
`)
  }

  function loadGtm() {
    const containerId = String(config.gtmContainerId || '').trim()
    if (!containerId || !hasConsent('analytics')) return

    appendInlineScript('ozero-gtm-init', `
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
`)
    appendScript('ozero-gtm', `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`)
  }

  function loadMetaPixel() {
    const pixelId = String(config.metaPixelId || '').trim()
    if (!pixelId || !allowsMarketing()) return

    appendInlineScript('ozero-meta-pixel', `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${pixelId}');
fbq('track', 'PageView');
`)
  }

  function loadAllowedScripts() {
    loadGa4()
    loadGtm()
    loadMetaPixel()
  }

  loadAllowedScripts()
  window.addEventListener('ozero:consent-updated', loadAllowedScripts)
})
