<script setup lang="ts">
definePageMeta({ layout: false, middleware: ['vip-language'] })
const { copy, assets, invitationPath, cart } = useVipCampaign()
const { data: product, status, error, refresh } = await useVipProduct()
const purchase = useProductPurchase(product)
const selectedView = ref(0)
const requestedView = ref(0)
const loadedViews = ref<number[]>([])
const views = computed(() => [
  { src: assets + '/glove-back.jpg', label: copy.value.backImage },
  { src: assets + '/glove-palm.jpg', label: copy.value.palm },
])
const activeView = computed(() => views.value[selectedView.value] || views.value[0]!)
function changeView(direction: number) {
  requestedView.value = (requestedView.value + direction + views.value.length) % views.value.length
  if (loadedViews.value.includes(requestedView.value)) selectedView.value = requestedView.value
}
function imageLoaded(index: number) {
  if (!loadedViews.value.includes(index)) loadedViews.value.push(index)
  if (requestedView.value === index) selectedView.value = index
}
function imageFailed(index: number) {
  if (requestedView.value === index) requestedView.value = selectedView.value
}
onMounted(() => cart.hydrate())
useSeoMeta({ title: () => copy.value.boutique, description: 'OZERO private glove selection.', robots: 'noindex, nofollow, noarchive' })
</script>
<template>
  <VipShell show-bag>
    <main class="vip-boutique">
      <NuxtLink class="vip-back" :to="{ path: invitationPath, query: { view: 'invitation' } }"><span aria-hidden="true">←</span>{{ copy.back }}</NuxtLink>
      <div v-if="status === 'pending'" class="vip-error" role="status"><div class="paper-seal vip-loading-seal"><VipEmblem /></div><p>{{ copy.loading }}</p></div>
      <div v-else-if="error || !product" class="vip-error" role="alert"><h1>{{ copy.unavailable }}</h1><p>{{ copy.unavailableBody }}</p><button type="button" class="purchase" @click="refresh()">{{ copy.retry }}</button></div>
      <template v-else>
        <div class="vip-boutique-head"><p class="invitation-mark">{{ copy.boutique }}</p><span lang="en">ARAMCO KOREA CHAMPIONSHIP · 2026</span></div>
        <div class="vip-product-grid">
          <section class="vip-gallery" :aria-label="product.title">
            <div class="vip-image-stage" :aria-busy="requestedView !== selectedView">
              <span class="vip-gallery-caption" lang="en">OZERO / PRIVATE SELECTION</span>
              <NuxtImg
                v-for="(view, index) in views" :key="view.src"
                class="vip-gallery-image" :class="{ 'is-active': selectedView === index }"
                :src="view.src" :alt="product.title + ' — ' + view.label"
                :aria-hidden="selectedView !== index"
                width="720" height="960" sizes="90vw md:45vw lg:620px"
                loading="eager" :preload="index === 0"
                @load="imageLoaded(index)" @error="imageFailed(index)"
              />
              <div class="vip-image-controls">
                <button class="vip-image-nav vip-image-prev" type="button" :aria-label="views[(selectedView + views.length - 1) % views.length]?.label" @click="changeView(-1)"><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M26 10H4m6-6-6 6 6 6" /></svg></button>
                <button class="vip-image-nav vip-image-next" type="button" :aria-label="views[(selectedView + 1) % views.length]?.label" @click="changeView(1)"><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M4 10h22m-6-6 6 6-6 6" /></svg></button>
              </div>
              <span class="sr-only" role="status">{{ activeView.label }}</span>
              <span class="vip-image-number" aria-hidden="true">0{{ selectedView + 1 }} / 0{{ views.length }}</span>
            </div>
          </section>
          <section class="vip-product-info" :aria-label="copy.boutique">
            <div class="paper-seal vip-product-seal" aria-hidden="true"><VipEmblem /></div>
            <p class="vip-product-kicker" lang="en">PERSONALLY RESERVED</p>
            <h1>{{ copy.product }}</h1>
            <p class="vip-product-name">{{ product.title }}</p>
            <p class="vip-product-description">{{ copy.detail }}</p>
            <p class="vip-price">{{ purchase.priceLabel }}<span>{{ product.currency }}</span></p>
            <p class="vip-product-note">{{ copy.note }}</p>
            <VipPurchaseForm :product="product" :purchase="purchase" @color="purchase.selectedColor = $event" @size="purchase.selectedSize = $event" @quantity="purchase.quantity = $event" @submit="purchase.submit()" />
            <details class="vip-product-details"><summary>{{ copy.details }}</summary><p>{{ copy.detailsBody }}</p></details>
          </section>
        </div>
        <footer class="letter-foot"><span lang="en">07 — 11 OCTOBER 2026<br>NEW KOREA COUNTRY CLUB</span><span lang="en">© OZERO 2026</span><NuxtLink class="vip-back" :to="{ path: invitationPath, query: { view: 'invitation' } }">{{ copy.back }}</NuxtLink></footer>
      </template>
    </main>
  </VipShell>
</template>
<style scoped>
.vip-boutique{max-width:1260px;width:calc(100% - 112px);margin:5px auto 0;padding-bottom:18px}.vip-boutique-head{display:flex;justify-content:space-between;align-items:center;gap:25px;margin:35px 0 24px;padding-bottom:20px;border-bottom:1px solid #cfc3b1}.vip-boutique-head .invitation-mark{text-align:left}.vip-boutique-head>span{font-size:11px;letter-spacing:.09em;color:var(--muted)}.vip-product-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:76px;align-items:start;margin-bottom:56px}.vip-gallery{min-width:0}.vip-image-stage{position:relative;aspect-ratio:4/5;background:#f6f6f6;border:1px solid #d3c8b7;overflow:hidden;isolation:isolate}.vip-image-stage>.vip-gallery-image{position:absolute;inset:0;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;object-position:center;opacity:0;transform:scale(.985);transition:opacity .55s cubic-bezier(.22,1,.36,1),transform .7s cubic-bezier(.22,1,.36,1);pointer-events:none}.vip-image-stage>.vip-gallery-image.is-active{opacity:1;transform:scale(1)}.vip-gallery-caption{position:absolute;z-index:1;top:22px;left:24px;font-size:10px;letter-spacing:.13em;color:#6d6050}.vip-image-controls{position:absolute;z-index:2;left:20px;bottom:16px;display:flex;align-items:center;gap:12px}.vip-image-controls:after{content:"";position:absolute;left:50%;top:16px;height:12px;border-left:1px solid #9a876a66;pointer-events:none}.vip-image-nav{width:44px;height:44px;padding:0;display:grid;place-items:center;background:transparent;border:0;color:#786347}.vip-image-nav svg{width:28px;height:20px;fill:none;stroke:currentColor;stroke-width:1;transition:transform .2s ease}.vip-image-nav:focus-visible{outline-offset:0}@media(hover:hover){.vip-image-prev:hover svg{transform:translateX(-3px)}.vip-image-next:hover svg{transform:translateX(3px)}}.vip-image-number{position:absolute;z-index:2;bottom:29px;right:24px;font-size:11px;letter-spacing:.1em;color:#6d6050}.vip-product-info{padding:8px 0 0;min-width:0}.vip-product-seal{width:58px;height:58px;margin:7px 0 30px}.vip-product-seal :deep(img){width:39px;height:39px}.vip-product-kicker{font-size:11px;letter-spacing:.15em;color:var(--bronze);margin:0 0 15px}.vip-product-info h1{font:44px/1.13 var(--serif);font-weight:400;letter-spacing:-.035em;margin:0 0 18px}.vip-product-name{font-size:13px;line-height:1.7;color:var(--muted);margin:0 0 18px}.vip-product-description{font-size:15px;line-height:1.9;color:var(--muted);margin:0 0 22px;max-width:410px}.vip-price{font:30px/1.3 var(--serif);margin:0 0 10px}.vip-price span{font:11px/1.5 var(--sans);margin-left:10px;letter-spacing:.09em}.vip-product-note{font-size:11px;line-height:1.8;color:var(--muted);margin:0 0 24px}.vip-product-details{margin-top:26px;border-top:1px solid #cfc3b1;border-bottom:1px solid #cfc3b1;font-size:13px}.vip-product-details summary{padding:17px 0;cursor:pointer}.vip-product-details p{line-height:1.9;color:var(--muted);margin:0 0 20px}.vip-loading-seal{margin:30px auto}.vip-boutique :deep(.vip-purchase-form fieldset){border:0;padding:0;margin:0 0 22px}.vip-boutique :deep(.vip-purchase-form legend){font-size:13px;margin-bottom:11px}.vip-boutique :deep(.vip-colors){display:flex;gap:12px}.vip-boutique :deep(.vip-color-choice){display:flex;align-items:center;gap:12px;font-size:13px;min-height:44px;padding:4px 12px 4px 4px}.vip-boutique :deep(.vip-color-chip){width:22px;height:22px;border-radius:50%;outline:1px solid #8b7b65;outline-offset:3px}.vip-boutique :deep(.vip-size-options){display:flex;gap:10px;flex-wrap:wrap}.vip-boutique :deep(.vip-size-options button){min-width:58px;min-height:48px;border:1px solid #bcb09c;font-size:14px}.vip-boutique :deep(.vip-size-options button[aria-pressed=true]){background:#302b27;color:#f3f0e8;border-color:#302b27}.vip-boutique :deep(.vip-size-options button:disabled){opacity:.4;text-decoration:line-through;cursor:not-allowed}.vip-boutique :deep(.vip-quantity-row){display:flex;align-items:center;justify-content:flex-start;gap:35px;font-size:13px;margin:0 0 24px}.vip-boutique :deep(.vip-quantity){display:flex;align-items:center;border:1px solid #c7bca9}.vip-boutique :deep(.vip-quantity button){width:44px;height:44px;font-size:18px}.vip-boutique :deep(.vip-quantity output){min-width:35px;text-align:center;font-size:14px}.vip-boutique :deep(.vip-quantity button:disabled){opacity:.3}.vip-boutique :deep(.vip-add){width:100%;min-width:0}.vip-boutique :deep(.vip-add:disabled){opacity:.5;cursor:not-allowed}.vip-boutique :deep(.vip-purchase-message){font-size:13px;margin-bottom:16px;color:#744b38}:global(.vip-experience[data-language=ko]) .vip-product-info h1{font-family:var(--sans);font-size:34px;line-height:1.5;word-break:keep-all}
@media(max-width:1000px){.vip-product-grid{gap:36px}.vip-boutique{width:calc(100% - 64px)}.vip-product-info h1{font-size:37px}}
@media(max-width:760px){.vip-boutique{width:calc(100% - 44px)}.vip-boutique-head{margin:22px 0 18px;display:block}.vip-boutique-head>span{display:block;margin-top:8px;font-size:10px}.vip-product-grid{grid-template-columns:1fr;gap:36px;margin-bottom:36px}.vip-image-stage{aspect-ratio:1/1.1}.vip-gallery-caption{font-size:10px;left:18px;top:17px}.vip-product-info{padding:0 3px}.vip-product-seal{display:none}.vip-product-info h1{font-size:38px}.vip-product-description{font-size:15px}.vip-product-note{font-size:12px}.vip-boutique .letter-foot{grid-template-columns:1fr;gap:10px}.vip-boutique .letter-foot>span:nth-child(2){grid-row:3}.vip-boutique :deep(.purchase-note){text-align:center}.vip-boutique .vip-back{font-size:12px}}
</style>
