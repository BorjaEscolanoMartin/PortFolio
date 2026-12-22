/** Whether the device's main pointer cannot hover (touch screens): `(hover: none)`. */
export function prefersNoHover(): boolean {
  return matchMedia('(hover: none)').matches;
}
