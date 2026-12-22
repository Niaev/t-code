const article = document.getElementById('doc-article');

try {
  const source = await fetch('./README.md');
  if (!source.ok) throw new Error('Could not load documentation.');
  // Only render the README shipped with this build.
  const template = document.createElement('template');
  template.innerHTML = globalThis.marked.parse(await source.text());
  const content = template.content;
  const counts = new Map();
  for (const heading of content.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const slug = heading.textContent.trim().toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const previous = counts.get(slug) ?? 0;
    heading.id = previous ? `${slug}-${previous}` : slug;
    counts.set(slug, previous + 1);
  }
  const contents = content.querySelector('#table-of-contents');
  while (contents?.previousSibling) contents.previousSibling.remove();
  for (const link of content.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (!/^(?:[a-z]+:|\/\/|#|imgs\/)/i.test(href)) {
      link.href = new URL(href, 'https://github.com/Niaev/t-code/blob/HEAD/');
    }
  }
  for (const table of content.querySelectorAll('table')) {
    const scroller = document.createElement('div');
    scroller.className = 'doc-table';
    table.before(scroller);
    scroller.append(table);
    if (table.querySelector('img[src^="imgs/alphabet/"]')) {
      const link = document.createElement('a');
      link.className = 'button alphabet-doc-link';
      link.href = './alphabet.html';
      link.textContent = 'Interact with the alphabet →';
      scroller.before(link);
    }
  }
  article.replaceChildren(content);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch (error) {
  article.textContent = error.message;
} finally {
  article.removeAttribute('aria-busy');
}
