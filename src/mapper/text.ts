const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '')

const TAG = /^<\/?(?:!|a|abbr|article|audio|b|base|big|blockquote|body|br|button|caption|center|code|col|colgroup|dd|del|details|div|dl|dt|em|embed|figure|font|footer|form|frame|h[1-6]|head|header|hr|html|i|iframe|img|input|ins|label|li|link|main|mark|math|meta|nav|object|ol|option|p|pre|q|s|script|section|select|small|source|span|strike|strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|title|tr|tt|u|ul|video)\b/i

/** Imported HTML is displayed as text, never injected into an editor. */
export const pointMongoText = (v: unknown) =>
  text(v)
    .replace(/<\/(?:td|th)>/gi, '\t')
    .replace(/<\/(?:p|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^<>]*>?/g, (tag) => (TAG.test(tag) || /[=/]/.test(tag) ? '' : tag)) // an author's own <caster level> stays
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim()
