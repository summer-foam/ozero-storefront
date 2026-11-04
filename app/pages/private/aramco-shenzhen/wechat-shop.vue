<script setup lang="ts">
import { VIP_CAMPAIGN_PATH } from '~~/config/vip-campaign'

definePageMeta({ layout: false, middleware: ['vip-language'] })

useSeoMeta({
  title: 'OZERO | WeChat Shop',
  description: 'Scan the code with WeChat to view the OZERO product.',
  robots: 'noindex, nofollow, noarchive',
})
</script>

<template>
  <VipShell class="wechat-shop-page">
    <main class="wechat-shop" aria-labelledby="wechat-shop-title">
      <NuxtLink class="vip-back" :to="{ path: VIP_CAMPAIGN_PATH, query: { view: 'invitation' } }"><span aria-hidden="true">←</span>Back to invitation</NuxtLink>
      <header class="wechat-shop__heading">
        <p class="eyebrow">OZERO · WECHAT SHOP</p>
        <h1 id="wechat-shop-title">A little closer.</h1>
        <p lang="zh-CN">在微信中长按下方图片，选择识别二维码，进入微信小店。</p>
        <p>In WeChat, press and hold the image, then choose to recognize the code.</p>
      </header>
      <figure class="wechat-shop__figure">
        <NuxtImg
          class="wechat-shop__image"
          src="/image/wxshop.JPG"
          alt="OZERO golf glove product card with a WeChat Shop code"
          width="1020"
          height="1647"
          quality="100"
          loading="eager"
          aria-describedby="wechat-shop-scan-hint"
        />
        <figcaption id="wechat-shop-scan-hint">
          <span lang="zh-CN">电脑浏览请使用手机微信「扫一扫」。无法识别时，可打开原图后重试。</span>
          <span>On a computer, scan with WeChat on your phone.</span>
        </figcaption>
      </figure>
      <a class="wechat-shop__original" href="/image/wxshop.JPG">Open original image ↗</a>
    </main>
  </VipShell>
</template>

<style scoped>
.wechat-shop-page {
  background: #eeeeec;
}

.wechat-shop {
  width: min(100% - 40px, 680px);
  margin: 0 auto;
  padding: 0 0 48px;
}

.wechat-shop__heading {
  margin: 20px 0 28px;
  text-align: center;
}

.wechat-shop__heading .eyebrow {
  color: var(--muted);
  font-size: 10px;
}

.wechat-shop__heading h1 {
  margin: 10px 0 16px;
  font: 400 clamp(30px, 6vw, 44px)/1.15 var(--serif);
}

.wechat-shop__heading p:not(.eyebrow) {
  margin: 6px 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
}

.wechat-shop__figure {
  width: min(100%, 400px);
  margin: 0 auto;
}

.wechat-shop__image {
  width: 100%;
  height: auto;
  -webkit-touch-callout: default;
}

.wechat-shop__figure figcaption {
  margin-top: 18px;
  color: var(--muted);
  font-size: 12px;
  text-align: center;
}

.wechat-shop__figure figcaption span {
  display: block;
  margin-top: 4px;
}

.wechat-shop__original {
  display: block;
  width: fit-content;
  min-height: 44px;
  margin: 12px auto 0;
  padding: 10px 0;
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
