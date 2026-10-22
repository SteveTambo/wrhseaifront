// Reloads the page. A module of its own so tests can mock it: under the
// vmThreads test pool jsdom's window.location cannot be redefined or spied on.
export function reloadPage() {
  window.location.reload();
}
