export function wheelZoom(event, scale, maximum = 4, minimum = 1) {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 240 : 1;
  return Math.max(minimum, Math.min(maximum, scale * Math.exp(-event.deltaY * unit * .002)));
}
