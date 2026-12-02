// The URL identifies the complete experience, including links shared with others.
const designs = ['swiss', 'brutalist', 'modernist', 'apple', 'typography', 'blog', 'minimal'];
const requestedDesign = new URLSearchParams(location.search).get('style');
const design = designs.includes(requestedDesign) ? requestedDesign : 'swiss';
document.documentElement.dataset.design = design;

document.addEventListener('DOMContentLoaded', () => {
  const picker = document.querySelector('#design');
  picker.value = design;
  picker.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('style', picker.value);
    location.assign(url);
  });
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.origin !== location.origin || link.getAttribute('href').startsWith('#')) continue;
    const target = new URL(link.href);
    target.searchParams.set('style', design);
    link.href = target.href;
  }
});
