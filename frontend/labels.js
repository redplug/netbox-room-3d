export const MAX_LABELS = 4;
export const labelValue = (device, key) => String(device.labels?.[key] ?? '').trim();
export const pickFields = (fields, keys) => keys.flatMap(key => fields.filter(field => field.key === key));
export const identifierFields = fields => fields.filter(field => field.identifier);
export const hasLabels = (racks, keys) => racks.every(rack => rack.devices.every(device => keys.every(key => key in (device.labels || {}))));

// Adds values without dropping loaded ones, so returning to the saved fields needs no request.
export function mergeLabels(racks, updated) {
  const values = new Map(updated.flatMap(rack => rack.devices.map(device => [device.id, device.labels])));
  for (const rack of racks) for (const device of rack.devices)
    if (values.has(device.id)) device.labels = { ...device.labels, ...values.get(device.id) };
}
export function toggleLabel(selected, key) {
  if (selected.includes(key)) {
    if (selected.length === 1) throw new Error('라벨 항목은 1개 이상 필요합니다. 다른 항목을 먼저 고르세요.');
    return selected.filter(value => value !== key);
  }
  if (selected.length >= MAX_LABELS) throw new Error(`라벨 항목은 최대 ${MAX_LABELS}개까지 고를 수 있습니다. 먼저 하나를 해제하세요.`);
  return [...selected, key];
}
export function moveLabel(selected, key, offset) {
  const from = selected.indexOf(key), to = from + offset, next = [...selected];
  if (from < 0 || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
