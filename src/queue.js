export function shuffleUpcoming(queue, currentId) {
  const start = queue.findIndex((track) => track.id === currentId) + 1;
  const shuffled = [...queue];
  for (let index = shuffled.length - 1; index > start; index -= 1) {
    const other = start + Math.floor(Math.random() * (index - start + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function nextTrack(queue, currentId, direction, wrap) {
  const current = queue.findIndex((track) => track.id === currentId);
  if (current === -1) return direction > 0 ? queue[0] : queue.at(-1);
  const index = current + direction;
  return queue[index] ?? (wrap && queue.length > 1 ? queue.at(direction > 0 ? 0 : -1) : undefined);
}

export function moveTrack(queue, id, direction) {
  const index = queue.findIndex((track) => track.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= queue.length) return queue;
  const moved = [...queue];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}
