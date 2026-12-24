// Browsers have no lazy loading for video posters, so load each one just before
// it scrolls into view.
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      const video = target as HTMLVideoElement;
      video.poster = video.dataset.poster!;
      observer.unobserve(video);
    }
  },
  { rootMargin: '50% 0px' },
);
for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-poster]')) observer.observe(video);
