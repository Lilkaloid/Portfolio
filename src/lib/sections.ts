/**
 * Removes headings that have nothing under them from rendered Markdown, so an
 * unfilled section never shows. A heading followed by a deeper heading that has
 * content is kept. HTML comments count as empty.
 */
export function dropEmptySections(html: string): string {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  // Alternates: [intro, heading, content, heading, content, …]
  const parts = withoutComments.split(/(<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>)/);

  let kept = '';
  let levelBelow = 0; // level of the nearest kept heading further down, 0 = none
  for (let i = parts.length - 1; i > 0; i -= 2) {
    const heading = parts[i - 1];
    const content = parts[i];
    const level = Number(heading[2]);
    if (content.trim() || levelBelow > level) {
      kept = heading + content + kept;
      levelBelow = level;
    }
  }
  return (parts[0].trim() ? parts[0] : '') + kept;
}
