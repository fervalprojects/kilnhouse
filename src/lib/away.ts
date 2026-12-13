/** Marks the parts of the page that are off the screen with data-away, which pauses their
 *  CSS animations (globals.css). Browsers keep those running, and in step with the page, for
 *  as long as their element exists. */
export function markAway() {
  const observer = new IntersectionObserver(
    (entries) => entries.forEach(({ target, isIntersecting }) => target.toggleAttribute("data-away", !isIntersecting)),
    // Stages touch each other, and an edge on the edge of the screen counts as seen.
    { rootMargin: "-1px" },
  );
  document.querySelectorAll("main [data-stage], footer").forEach((part) => observer.observe(part));
  return () => observer.disconnect();
}
