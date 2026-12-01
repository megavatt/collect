function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function placeholderDataUri(title: string, emoji = "🎁"): string {
  const label = esc(title.length > 24 ? title.slice(0, 23) + "…" : title);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><rect width='600' height='600' fill='#fffaf3'/><circle cx='300' cy='255' r='170' fill='#e8490f' opacity='0.12'/><text x='300' y='320' text-anchor='middle' font-size='170'>${emoji}</text><text x='300' y='505' text-anchor='middle' font-family='Arial,sans-serif' font-size='28' font-weight='700' fill='#33241a'>${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}