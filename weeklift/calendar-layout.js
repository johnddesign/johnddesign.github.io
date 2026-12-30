export function calendarLanes(items) {
  const groups = [];
  const ordered = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
  for (const item of ordered) {
    const group = groups.at(-1);
    if (!group || item.start >= group.end) {
      groups.push({ end: item.end, items: [item] });
    } else {
      group.items.push(item);
      group.end = Math.max(group.end, item.end);
    }
  }
  return groups.flatMap(group => {
    const lanes = [];
    let leftLane = 0, latestPlacement = 0;
    const placed = group.items.map(item => {
      let lane = lanes.findIndex(end => item.start >= end);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = item.end;
      if (item.placedAt > latestPlacement) {
        latestPlacement = item.placedAt;
        leftLane = lane;
      }
      return { item, lane };
    });
    const width = 100 / lanes.length;
    return placed.map(({item,lane}) => {
      const column = lane === leftLane ? 0 : lane === 0 ? leftLane : lane;
      return {item, left: column * width, width};
    });
  });
}
