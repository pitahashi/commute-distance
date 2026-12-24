/* Tabler Icons v3.34.1 · https://github.com/tabler/tabler-icons/tree/v3.34.1/icons/outline
MIT License

Copyright (c) 2020-2024 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
export const icons = {
  expand: [
    'M4 8v-2a2 2 0 0 1 2 -2h2',
    'M4 16v2a2 2 0 0 0 2 2h2',
    'M16 4h2a2 2 0 0 1 2 2v2',
    'M16 20h2a2 2 0 0 0 2 -2v-2',
  ], // maximize
  shrink: [
    'M15 19v-2a2 2 0 0 1 2 -2h2',
    'M15 5v2a2 2 0 0 0 2 2h2',
    'M5 15h2a2 2 0 0 1 2 2v2',
    'M5 9h2a2 2 0 0 0 2 -2v-2',
  ], // minimize
  train: [
    'M21 13c0 -3.87 -3.37 -7 -10 -7h-8',
    'M3 15h16a2 2 0 0 0 2 -2',
    'M3 6v5h17.5',
    'M3 11v4',
    'M8 11v-5',
    'M13 11v-4.5',
    'M3 19h18',
  ], // train
  help: [
    'M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0',
    'M12 16v.01',
    'M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483',
  ], // help-circle
  share: [
    'M6 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    'M18 6m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    'M18 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    'M8.7 10.7l6.6 -3.4',
    'M8.7 13.3l6.6 3.4',
  ], // share
  radius: [
    'M21 12h-8a1 1 0 1 0 -1 1v8a9 9 0 0 0 9 -9',
    'M16 9a5 5 0 1 0 -7 7',
    'M20.486 9a9 9 0 1 0 -11.482 11.495',
  ], // radar
  route: [
    'M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0',
    'M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4z',
    'M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5',
  ], // route
  x: ['M18 6l-12 12', 'M6 6l12 12'], // x
  arrow: ['M9 6l6 6l-6 6'], // chevron-right
  pin: [
    'M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0',
    'M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z',
  ], // map-pin
  swap: ['M7 3l0 18', 'M10 6l-3 -3l-3 3', 'M20 18l-3 3l-3 -3', 'M17 21l0 -18'], // arrows-up-down
  layers: ['M12 4l-8 4l8 4l8 -4l-8 -4', 'M4 12l8 4l8 -4', 'M4 16l8 4l8 -4'], // stack-2
  target: [
    'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0',
    'M12 2l0 2',
    'M12 20l0 2',
    'M20 12l2 0',
    'M2 12l2 0',
  ], // current-location
  plus: ['M12 5l0 14', 'M5 12l14 0'], // plus
  minus: ['M5 12l14 0'], // minus
}

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
