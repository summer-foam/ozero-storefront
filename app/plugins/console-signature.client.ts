/**
 * Prints a branded signature and font attribution to the browser console.
 * Client-only: the console banner has no meaning during SSR.
 */
// ASCII art banner ("Made by Ryo", slant figlet). Built from an array of
// single-quoted lines: the art contains a backtick, which would break a
// template literal, and backslashes are escaped (\\) to render literally.
const SIGNATURE = [
  '',
  '  __  ___        __      __          ___          ',
  '  /  |/  /__ ____/ /__   / /  __ __  / _ \\__ _____ ',
  ' / /|_/ / _ `/ _  / -_) / _ \\/ // / / , _/ // / _ \\',
  '/_/  /_/\\_,_/\\_,_/\\__/ /_.__/\\_, / /_/|_|\\_, /\\___/',
  '                            /___/       /___/   ',
  '',
].join('\n')

export default defineNuxtPlugin(() => {

  console.log(
    '%c%s',
    'color:#286fe0;font-weight:700;line-height:1.1;',
    SIGNATURE,
  )
  console.log(
    '%cIzumi Konata Dev%c - Luck☆Star',
    'font-weight:700;color:#7A88B7;',
    'color:#888;',
  )
  console.log(
    '%cFont: MiSans%c — © Xiaomi, free for commercial use. https://hyperos.mi.com/font',
    'font-weight:700;color:#ff6900;',
    'color:#888;',
  )
})
