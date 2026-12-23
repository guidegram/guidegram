export type AiTransformMode = 'professional' | 'typography' | 'summarize' | 'emojify' | 'bulletize'

export function transformSelectedText(
  selected: string,
  mode: AiTransformMode
): { text: string; toast: string } {
  let result = selected
  switch (mode) {
    case 'professional': {
      result = result
        .replace(/\bمیخوام\b/g, 'می‌خواهم')
        .replace(/\bمیخوای\b/g, 'می‌خواهی')
        .replace(/\bمیخواد\b/g, 'می‌خواهد')
        .replace(/\bمیخوایم\b/g, 'می‌خواهیم')
        .replace(/\bمیخوان\b/g, 'می‌خواهند')
        .replace(/\bنمیدونم\b/g, 'اطلاعی ندارم')
        .replace(/\bمیشه\b/g, 'می‌شود')
        .replace(/\bنمیشه\b/g, 'امکان‌پذیر نیست')
        .replace(/\bباشه\b/g, 'بسیار خوب')
        .replace(/\bاوکی\b/g, 'مورد تأیید است')
        .replace(/\bمرسی|ممنون\b/g, 'سپاسگزارم')
        .replace(/\bدمت گرم\b/g, 'از لطف شما بسیار سپاسگزارم')
        .replace(/\bدستت درد نکنه\b/g, 'از زحمات ارزشمند شما متشکرم')
        .replace(/\bسلام\b/g, 'با سلام و احترام')
        .replace(/\bخوبی\b/g, 'امیدوارم حال شما عالی باشد')
        .replace(/\bgonna\b/gi, 'going to')
        .replace(/\bwanna\b/gi, 'want to')
        .replace(/\bgotta\b/gi, 'must')
        .replace(/\bhey|yo\b/gi, 'Dear Sir/Madam,')
        .replace(/\bthx|thanks\b/gi, 'Thank you very much')
        .replace(/\bplz|pls\b/gi, 'Please')
        .replace(/\basap\b/gi, 'as soon as possible')
        .replace(/\bi think\b/gi, 'In my professional assessment')
      return { text: result, toast: 'Converted selection to professional tone' }
    }
    case 'typography': {
      result = result
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/[ \t]+/g, ' ')
        .replace(/\s+([.,!?;:،؛؟])/g, '$1')
        .replace(/([.,!?;:،؛؟])(?=[^\s.,!?;:،؛؟\n])/g, '$1 ')
        .replace(/\bمی\s+/g, 'می\u200c')
        .replace(/\bنمی\s+/g, 'نمی\u200c')
        .replace(/\s+تر\b/g, '\u200cتر')
        .replace(/\s+ترین\b/g, '\u200cترین')
        .replace(/\s+ها\b/g, '\u200cها')
        .replace(/\s+های\b/g, '\u200cهای')
        .replace(/\s+هایی\b/g, '\u200cهایی')
      result = result.replace(/(^\s*\w|[.!?]\s*\w)/g, (c) => c.toUpperCase())
      return { text: result, toast: 'Typography & punctuation polished' }
    }
    case 'summarize': {
      const sentences = result.split(/([.!?؟\n]+)/).filter((s) => s.trim().length > 0)
      if (sentences.length > 2) {
        result = `📌 خلاصه: ${sentences[0].trim()}... ${sentences[sentences.length - 1].trim()}`
      } else {
        result = `📌 خلاصه: ${result.trim()}`
      }
      return { text: result, toast: 'Summarized selection' }
    }
    case 'emojify': {
      result = result
        .replace(/\b(سلام|درود)\b/g, '$1 👋')
        .replace(/\b(عالی|خوب|فوق‌العاده|perfect|great|awesome)\b/gi, '$1 ✨')
        .replace(/\b(بله|اوکی|تأیید|موافقم|yes|done|ok)\b/gi, '$1 ✅')
        .replace(/\b(ممنون|تشکر|سپاس|thanks|thank you)\b/gi, '$1 🙏')
        .replace(/\b(مهم|توجه|نکته|important|note)\b/gi, '$1 📌')
        .replace(/\b(سریع|فوری|زود|fast|urgent|quick)\b/gi, '$1 ⚡')
        .replace(/\b(عشق|دوست|love|heart)\b/gi, '$1 ❤️')
        .replace(/\b(هشدار|خطا|warning|error)\b/gi, '$1 ⚠️')
      return { text: result, toast: 'Added expressive emojis to selection' }
    }
    case 'bulletize': {
      const lines = result.split(/\r?\n/).filter((l) => l.trim().length > 0)
      result = lines.map((l) => (l.trim().startsWith('•') || l.trim().startsWith('-') ? l : `• ${l.trim()}`)).join('\n')
      return { text: result, toast: 'Converted selection to bullet list' }
    }
  }
}
